import type { Request, Response } from 'express';
import * as traces from '../services/traceService.js';
import { computeClusters } from '../services/clusterService.js';
import { listSections } from '../services/partsService.js';
import { parseTimeSignature } from '../lib/music.js';
import { toBand, toUser } from '../sockets/realtime.js';
import { prisma } from '../lib/prisma.js';

const base = (req: Request) => ({ actorId: req.user!.id, bandId: req.song!.bandId, songId: req.song!.id });

/** GET ?scope=mine|shared — `mine` returns private+shared traces of the caller only. */
export async function list(req: Request, res: Response) {
  const { scope } = (req.valid?.query ?? { scope: 'mine' }) as { scope: 'mine' | 'shared' };
  res.json(scope === 'shared' ? await traces.listShared(req.song!.id) : await traces.listMine(req.song!.id, req.user!.id));
}

export async function create(req: Request, res: Response) {
  const { beatsPerBar } = parseTimeSignature(req.song!.timeSignature);
  const t = await traces.createTrace(req.song!.id, req.user!.id, req.song!.barCount, beatsPerBar, req.body);
  if (t.isShared) toBand(req.song!.bandId, 'trace:created', { ...base(req), traceId: t.id });
  else toUser(req.user!.id, 'trace:created', { ...base(req), traceId: t.id });
  res.status(201).json(t);
}

export async function update(req: Request, res: Response) {
  const { beatsPerBar } = parseTimeSignature(req.song!.timeSignature);
  const { before, after } = await traces.updateTrace(req.song!.id, req.user!.id, req.song!.barCount, beatsPerBar, String(req.params.id), req.body);
  const shareChanged = before.isShared !== after.isShared;
  if (before.isShared || after.isShared) {
    toBand(req.song!.bandId, shareChanged ? 'trace:shared' : 'trace:updated', { ...base(req), traceId: after.id, isShared: after.isShared });
  } else {
    toUser(req.user!.id, 'trace:updated', { ...base(req), traceId: after.id });
  }
  res.json(after);
}

export async function remove(req: Request, res: Response) {
  const t = await traces.deleteTrace(req.song!.id, req.user!.id, String(req.params.id));
  if (t.isShared) toBand(req.song!.bandId, 'trace:deleted', { ...base(req), traceId: t.id });
  else toUser(req.user!.id, 'trace:deleted', { ...base(req), traceId: t.id });
  res.status(204).end();
}

export async function share(req: Request, res: Response) {
  req.body = { isShared: true };
  return update(req, res);
}

export async function unshare(req: Request, res: Response) {
  req.body = { isShared: false };
  return update(req, res);
}

/** POST /traces/share-all { isShared?: boolean } */
export async function shareAll(req: Request, res: Response) {
  const isShared = req.body?.isShared !== false;
  const count = await traces.setAllShared(req.song!.id, req.user!.id, isShared);
  if (count) toBand(req.song!.bandId, 'trace:shared', { ...base(req), count, isShared });
  res.json({ updated: count });
}

/** GET /clusters — ranked trouble spots from shared traces. */
export async function clusters(req: Request, res: Response) {
  const [shared, sections, bandSize] = await Promise.all([
    traces.listShared(req.song!.id),
    listSections(req.song!.id),
    prisma.bandMember.count({ where: { bandId: req.song!.bandId } }),
  ]);
  const limit = Math.min(10, Math.max(1, Number(req.query.limit) || 5));
  // In a band, a spot only one person marked isn't a shared trouble spot.
  const minMembers = bandSize > 1 ? 2 : 1;
  res.json(computeClusters(shared, req.song!.barCount, sections, limit, minMembers));
}
