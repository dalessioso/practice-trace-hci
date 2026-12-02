/**
 * Thin wrapper around the Socket.IO server so services can broadcast without
 * importing socket code directly. Rooms: `band:<bandId>` and `user:<userId>`.
 */
import type { Server } from 'socket.io';

let io: Server | null = null;

export function attachRealtime(server: Server) {
  io = server;
}

export const bandRoom = (bandId: string) => `band:${bandId}`;
export const userRoom = (userId: string) => `user:${userId}`;

/** All realtime event names and their payloads. */
export type RealtimeEvent =
  | 'trace:created'
  | 'trace:updated'
  | 'trace:deleted'
  | 'trace:shared'
  | 'song:created'
  | 'song:updated'
  | 'song:deleted'
  | 'arrangement:updated'
  | 'cue:changed'
  | 'queue:changed'
  | 'version:saved'
  | 'band:updated';

export type RealtimePayload = { actorId: string; songId?: string; bandId: string; [k: string]: unknown };

/** Broadcast to everyone in the band room. */
export function toBand(bandId: string, event: RealtimeEvent, payload: RealtimePayload) {
  io?.to(bandRoom(bandId)).emit(event, payload);
}

/** Send only to one user's connected sockets (used for private trace changes). */
export function toUser(userId: string, event: RealtimeEvent, payload: RealtimePayload) {
  io?.to(userRoom(userId)).emit(event, payload);
}
