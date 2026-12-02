import type { Request, Response } from 'express';
import * as parts from '../services/partsService.js';
import { toBand } from '../sockets/realtime.js';

const id = (req: Request) => String(req.params.id);
const emitArrangement = (req: Request, what: string) =>
  toBand(req.song!.bandId, 'arrangement:updated', { actorId: req.user!.id, bandId: req.song!.bandId, songId: req.song!.id, what });
const emitCue = (req: Request) =>
  toBand(req.song!.bandId, 'cue:changed', { actorId: req.user!.id, bandId: req.song!.bandId, songId: req.song!.id });

// Tracks
export const listTracks = async (req: Request, res: Response) => {
  res.json(await parts.listTracks(req.song!.id, req.query.notes !== 'false'));
};
export const getTrack = async (req: Request, res: Response) => {
  res.json(await parts.getTrack(req.song!.id, id(req)));
};
export const createTrack = async (req: Request, res: Response) => {
  const t = await parts.createTrack(req.song!.id, req.body);
  emitArrangement(req, 'tracks');
  res.status(201).json(t);
};
export const updateTrack = async (req: Request, res: Response) => {
  const t = await parts.updateTrack(req.song!.id, req.song!.barCount, id(req), req.body);
  emitArrangement(req, req.body.notes ? 'notes' : 'tracks');
  res.json(t);
};
export const deleteTrack = async (req: Request, res: Response) => {
  await parts.deleteTrack(req.song!.id, id(req));
  emitArrangement(req, 'tracks');
  res.status(204).end();
};

// Sections
export const listSections = async (req: Request, res: Response) => {
  res.json(await parts.listSections(req.song!.id));
};
export const createSection = async (req: Request, res: Response) => {
  const s = await parts.createSection(req.song!.id, req.song!.barCount, req.body);
  emitArrangement(req, 'sections');
  res.status(201).json(s);
};
export const updateSection = async (req: Request, res: Response) => {
  const s = await parts.updateSection(req.song!.id, req.song!.barCount, id(req), req.body);
  emitArrangement(req, 'sections');
  res.json(s);
};
export const deleteSection = async (req: Request, res: Response) => {
  await parts.deleteSection(req.song!.id, id(req));
  emitArrangement(req, 'sections');
  res.status(204).end();
};

// Cues
export const listCues = async (req: Request, res: Response) => {
  res.json(await parts.listCues(req.song!.id));
};
export const createCue = async (req: Request, res: Response) => {
  const c = await parts.createCue(req.song!.id, req.song!.barCount, req.user!.id, req.body);
  emitCue(req);
  res.status(201).json(c);
};
export const updateCue = async (req: Request, res: Response) => {
  const c = await parts.updateCue(req.song!.id, req.song!.barCount, id(req), req.body);
  emitCue(req);
  res.json(c);
};
export const deleteCue = async (req: Request, res: Response) => {
  await parts.deleteCue(req.song!.id, id(req));
  emitCue(req);
  res.status(204).end();
};
