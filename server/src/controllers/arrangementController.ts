import type { Request, Response } from 'express';
import * as arr from '../services/arrangementService.js';
import { toBand } from '../sockets/realtime.js';

const payload = (req: Request) => ({ actorId: req.user!.id, bandId: req.song!.bandId, songId: req.song!.id });

export async function get(req: Request, res: Response) {
  res.json(await arr.getArrangement(req.song!.id));
}

/** Saves the whole arrangement and records a version. */
export async function save(req: Request, res: Response) {
  const result = await arr.saveArrangement(req.song!.id, req.song!.barCount, req.user!.id, req.body);
  toBand(req.song!.bandId, 'arrangement:updated', { ...payload(req), what: 'all' });
  toBand(req.song!.bandId, 'version:saved', { ...payload(req), versionId: result.version.id });
  res.json(result);
}

export async function listVersions(req: Request, res: Response) {
  res.json(await arr.listVersions(req.song!.id));
}

export async function getVersion(req: Request, res: Response) {
  res.json(await arr.getVersion(req.song!.id, String(req.params.id)));
}

export async function createVersion(req: Request, res: Response) {
  const v = await arr.createVersion(req.song!.id, req.user!.id, req.body.label);
  toBand(req.song!.bandId, 'version:saved', { ...payload(req), versionId: v.id });
  res.status(201).json(v);
}

export async function restore(req: Request, res: Response) {
  const result = await arr.restoreVersion(req.song!.id, String(req.params.id), req.user!.id);
  toBand(req.song!.bandId, 'arrangement:updated', { ...payload(req), what: 'all' });
  toBand(req.song!.bandId, 'version:saved', { ...payload(req), versionId: result.version.id });
  res.json(result);
}
