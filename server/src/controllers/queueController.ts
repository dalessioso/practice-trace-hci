import type { Request, Response } from 'express';
import * as queue from '../services/queueService.js';
import { toBand } from '../sockets/realtime.js';

const ctx = (req: Request) => [req.song!.bandId, req.song!.id] as const;
const emit = (req: Request) =>
  toBand(req.song!.bandId, 'queue:changed', { actorId: req.user!.id, bandId: req.song!.bandId, songId: req.song!.id });

export async function get(req: Request, res: Response) {
  res.json(await queue.getQueue(...ctx(req)));
}
export async function clear(req: Request, res: Response) {
  await queue.clearQueue(...ctx(req));
  emit(req);
  res.status(204).end();
}
export async function addItem(req: Request, res: Response) {
  const item = await queue.addItem(...ctx(req), req.song!.barCount, req.body);
  emit(req);
  res.status(201).json(item);
}
export async function updateItem(req: Request, res: Response) {
  const item = await queue.updateItem(...ctx(req), req.song!.barCount, String(req.params.id), req.body);
  emit(req);
  res.json(item);
}
export async function deleteItem(req: Request, res: Response) {
  await queue.deleteItem(...ctx(req), String(req.params.id));
  emit(req);
  res.status(204).end();
}
export async function reorder(req: Request, res: Response) {
  const q = await queue.reorder(...ctx(req), req.body.ids);
  emit(req);
  res.json(q);
}
