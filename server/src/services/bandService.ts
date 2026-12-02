/**
 * Bands, memberships and invite codes.
 */
import { randomInt } from 'node:crypto';
import type { Instrument } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { forbidden, HttpError, notFound } from '../lib/httpError.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates a 6-char human-friendly invite code (no 0/O/1/I). */
export function generateInviteCode() {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
}

const bandInclude = {
  members: {
    include: { user: { select: { id: true, displayName: true, email: true } } },
    orderBy: { joinedAt: 'asc' as const },
  },
};

/** Creates a band with the caller as OWNER. Retries on the (rare) invite-code collision. */
export async function createBand(userId: string, name: string, instrument: Instrument) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.band.create({
        data: {
          name,
          inviteCode: generateInviteCode(),
          members: { create: { userId, instrument, role: 'OWNER' } },
        },
        include: bandInclude,
      });
    } catch (e) {
      if ((e as { code?: string }).code !== 'P2002') throw e;
    }
  }
  throw new HttpError(500, 'Could not allocate an invite code');
}

/** Lists the caller's bands with members. */
export function listBandsForUser(userId: string) {
  return prisma.band.findMany({
    where: { members: { some: { userId } } },
    include: bandInclude,
    orderBy: { createdAt: 'asc' },
  });
}

/** Gets one band with members. */
export async function getBand(bandId: string) {
  const band = await prisma.band.findUnique({ where: { id: bandId }, include: bandInclude });
  if (!band) throw notFound('Band');
  return band;
}

/** Renames a band. */
export function renameBand(bandId: string, name: string) {
  return prisma.band.update({ where: { id: bandId }, data: { name }, include: bandInclude });
}

/**
 * Joins a band by invite code. Idempotent: if already a member, returns the band.
 * @throws 404 if the code does not exist
 */
export async function joinByCode(userId: string, inviteCode: string, instrument: Instrument) {
  const band = await prisma.band.findUnique({ where: { inviteCode } });
  if (!band) throw new HttpError(404, 'No band uses that invite code');
  await prisma.bandMember.upsert({
    where: { userId_bandId: { userId, bandId: band.id } },
    create: { userId, bandId: band.id, instrument },
    update: {},
  });
  return getBand(band.id);
}

/** Rotates the invite code (owner only, enforced by route). */
export async function rotateInviteCode(bandId: string) {
  return prisma.band.update({
    where: { id: bandId },
    data: { inviteCode: generateInviteCode() },
    include: bandInclude,
  });
}

/**
 * Updates a member's instrument. Members may change their own; owners may change anyone's.
 */
export async function updateMemberInstrument(
  bandId: string,
  memberId: string,
  instrument: Instrument,
  actor: { userId: string; role: string },
) {
  const member = await prisma.bandMember.findFirst({ where: { id: memberId, bandId } });
  if (!member) throw notFound('Member');
  if (member.userId !== actor.userId && actor.role !== 'OWNER') {
    throw forbidden('Only the owner can change another member’s instrument');
  }
  return prisma.bandMember.update({
    where: { id: memberId },
    data: { instrument },
    include: { user: { select: { id: true, displayName: true, email: true } } },
  });
}

/** Removes a member (self-leave, or owner removing someone). Owners cannot leave their own band. */
export async function removeMember(
  bandId: string,
  memberId: string,
  actor: { userId: string; role: string },
) {
  const member = await prisma.bandMember.findFirst({ where: { id: memberId, bandId } });
  if (!member) throw notFound('Member');
  if (member.userId !== actor.userId && actor.role !== 'OWNER') throw forbidden();
  if (member.role === 'OWNER') throw new HttpError(400, 'The owner cannot leave the band');
  await prisma.bandMember.delete({ where: { id: memberId } });
  return member;
}
