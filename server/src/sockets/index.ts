/**
 * Socket.IO server: JWT handshake auth, one room per band, and presence.
 *
 * Client -> server
 *   band:join     { bandId }                 join a band room (membership checked)
 *   presence:update { page, songId? }        where this user is in the app
 *   loop:start    { songId, startBar, endBar, tempoPercent }   band-synced loop
 *   loop:stop     { songId }
 *
 * Server -> client
 *   presence      { bandId, members: [{ userId, displayName, instrument, page, songId }] }
 *   loop:start / loop:stop  (relayed with `actorId`, `actorName`)
 *   plus data events from services (see realtime.ts)
 */
import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { verifyToken } from '../lib/jwt.js';
import { ensureUser } from '../middleware/auth.js';
import { prisma } from '../lib/prisma.js';
import { isAllowedOrigin } from '../app.js';
import { attachRealtime, bandRoom, userRoom } from './realtime.js';
import { z } from 'zod';

type Presence = { userId: string; displayName: string; instrument: string; page: string; songId?: string };

/** bandId -> socketId -> presence */
const presence = new Map<string, Map<string, Presence>>();

function presenceList(bandId: string) {
  const byUser = new Map<string, Presence>();
  for (const p of presence.get(bandId)?.values() ?? []) byUser.set(p.userId, p); // one entry per user
  return [...byUser.values()];
}

const JoinSchema = z.object({ bandId: z.string().min(1) });
const PresenceSchema = z.object({ page: z.string().max(40), songId: z.string().max(64).optional() });
const LoopSchema = z.object({
  songId: z.string().min(1),
  startBar: z.number().int().min(1),
  endBar: z.number().int().min(1),
  tempoPercent: z.number().int().min(50).max(150).default(100),
});

export function createSocketServer(http: HttpServer) {
  const io = new Server(http, {
    cors: { origin: (origin, cb) => cb(null, isAllowedOrigin(origin)), credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) return next(new Error('unauthorized'));
      const claims = await verifyToken(token);
      await ensureUser(claims);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: claims.sub } });
      socket.data.user = { id: user.id, displayName: user.displayName };
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as { id: string; displayName: string };
    socket.join(userRoom(user.id));
    let currentBand: string | null = null;
    let instrument = 'OTHER';

    const broadcastPresence = (bandId: string) =>
      io.to(bandRoom(bandId)).emit('presence', { bandId, members: presenceList(bandId) });

    const leaveCurrent = () => {
      if (!currentBand) return;
      presence.get(currentBand)?.delete(socket.id);
      socket.leave(bandRoom(currentBand));
      broadcastPresence(currentBand);
      currentBand = null;
    };

    socket.on('band:join', async (raw, ack?: (r: { ok: boolean; error?: string }) => void) => {
      const parsed = JoinSchema.safeParse(raw);
      if (!parsed.success) return ack?.({ ok: false, error: 'bad request' });
      const member = await prisma.bandMember.findUnique({
        where: { userId_bandId: { userId: user.id, bandId: parsed.data.bandId } },
      });
      if (!member) return ack?.({ ok: false, error: 'not a member' });
      leaveCurrent();
      currentBand = parsed.data.bandId;
      instrument = member.instrument;
      socket.join(bandRoom(currentBand));
      if (!presence.has(currentBand)) presence.set(currentBand, new Map());
      presence.get(currentBand)!.set(socket.id, { userId: user.id, displayName: user.displayName, instrument, page: 'songs' });
      broadcastPresence(currentBand);
      ack?.({ ok: true });
    });

    socket.on('presence:update', (raw) => {
      const parsed = PresenceSchema.safeParse(raw);
      if (!parsed.success || !currentBand) return;
      const entry = presence.get(currentBand)?.get(socket.id);
      if (!entry) return;
      Object.assign(entry, parsed.data);
      broadcastPresence(currentBand);
    });

    socket.on('loop:start', (raw) => {
      const parsed = LoopSchema.safeParse(raw);
      if (!parsed.success || !currentBand) return;
      socket.to(bandRoom(currentBand)).emit('loop:start', { ...parsed.data, actorId: user.id, actorName: user.displayName });
    });

    socket.on('loop:stop', (raw) => {
      if (!currentBand) return;
      const songId = typeof raw?.songId === 'string' ? raw.songId : undefined;
      socket.to(bandRoom(currentBand)).emit('loop:stop', { songId, actorId: user.id, actorName: user.displayName });
    });

    socket.on('disconnect', leaveCurrent);
  });

  attachRealtime(io);
  return io;
}
