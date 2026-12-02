import type { Request, Response } from 'express';
import * as bands from '../services/bandService.js';
import { toBand } from '../sockets/realtime.js';
import { prisma } from '../lib/prisma.js';
import { refreshPresence, removeFromBandRoom } from '../sockets/index.js';

export async function me(req: Request, res: Response) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  const myBands = await bands.listBandsForUser(req.user!.id);
  res.json({ user, bands: myBands });
}

export async function updateProfile(req: Request, res: Response) {
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: { displayName: req.body.displayName } });
  const myBands = await bands.listBandsForUser(req.user!.id);
  for (const b of myBands) toBand(b.id, 'band:updated', { actorId: user.id, bandId: b.id });
  refreshPresence(user.id, { displayName: user.displayName });
  res.json(user);
}

export async function list(req: Request, res: Response) {
  res.json(await bands.listBandsForUser(req.user!.id));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await bands.createBand(req.user!.id, req.body.name, req.body.instrument));
}

export async function get(req: Request, res: Response) {
  res.json(await bands.getBand(String(req.params.bandId)));
}

export async function rename(req: Request, res: Response) {
  const band = await bands.renameBand(String(req.params.bandId), req.body.name);
  toBand(band.id, 'band:updated', { actorId: req.user!.id, bandId: band.id });
  res.json(band);
}

export async function join(req: Request, res: Response) {
  const band = await bands.joinByCode(req.user!.id, req.body.inviteCode, req.body.instrument);
  toBand(band.id, 'band:updated', { actorId: req.user!.id, bandId: band.id });
  res.status(200).json(band);
}

export async function rotateInvite(req: Request, res: Response) {
  res.json(await bands.rotateInviteCode(String(req.params.bandId)));
}

export async function updateMember(req: Request, res: Response) {
  const bandId = String(req.params.bandId);
  const m = await bands.updateMemberInstrument(bandId, String(req.params.memberId), req.body.instrument, {
    userId: req.user!.id,
    role: req.membership!.role,
  });
  toBand(bandId, 'band:updated', { actorId: req.user!.id, bandId });
  refreshPresence(m.userId, { bandId, instrument: m.instrument });
  res.json(m);
}

export async function removeMember(req: Request, res: Response) {
  const bandId = String(req.params.bandId);
  const removed = await bands.removeMember(bandId, String(req.params.memberId), { userId: req.user!.id, role: req.membership!.role });
  await removeFromBandRoom(removed.userId, bandId);
  toBand(bandId, 'band:updated', { actorId: req.user!.id, bandId });
  res.status(204).end();
}
