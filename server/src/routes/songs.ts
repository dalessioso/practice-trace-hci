/**
 * /api/songs/:songId — everything scoped to one song. `requireSongMember` runs first,
 * so every handler can rely on `req.song` and the caller's band membership.
 *
 * GET|PATCH|DELETE  /songs/:songId
 * CRUD              /songs/:songId/tracks[/:id]
 * CRUD              /songs/:songId/sections[/:id]
 * CRUD              /songs/:songId/cues[/:id]
 * GET|PUT           /songs/:songId/arrangement          (PUT saves + snapshots a version)
 * GET|POST          /songs/:songId/versions
 * GET               /songs/:songId/versions/:id
 * POST              /songs/:songId/versions/:id/restore
 * GET               /songs/:songId/traces?scope=mine|shared
 * POST              /songs/:songId/traces
 * POST              /songs/:songId/traces/share-all
 * PATCH|DELETE      /songs/:songId/traces/:id
 * POST              /songs/:songId/traces/:id/share | /unshare
 * GET               /songs/:songId/clusters
 * GET|DELETE        /songs/:songId/queue
 * POST              /songs/:songId/queue/items
 * PUT               /songs/:songId/queue/items/reorder
 * PATCH|DELETE      /songs/:songId/queue/items/:id
 */
import { Router } from 'express';
import { z } from 'zod';
import { takesRouter } from './takes.js';
import * as songs from '../controllers/songController.js';
import * as parts from '../controllers/partsController.js';
import * as arr from '../controllers/arrangementController.js';
import * as traces from '../controllers/traceController.js';
import * as queue from '../controllers/queueController.js';
import { validate } from '../middleware/validate.js';
import { requireSongMember } from '../middleware/membership.js';
import {
  ArrangementBody,
  CreateTraceBody,
  CreateVersionBody,
  CueInput,
  QueueItemInput,
  ReorderBody,
  SectionInput,
  SongChildParams,
  SongParams,
  TraceQuery,
  TrackInput,
  UpdateQueueItemBody,
  UpdateSectionBody,
  UpdateSongBody,
  UpdateTraceBody,
  UpdateTrackBody,
} from '../validators/schemas.js';

export const songsRouter = Router({ mergeParams: true });

songsRouter.use('/:songId', validate({ params: SongParams.passthrough() }), requireSongMember);

songsRouter.use('/:songId/takes', takesRouter);

const child = { params: SongChildParams };

songsRouter.get('/:songId', songs.get);
songsRouter.patch('/:songId', validate({ body: UpdateSongBody }), songs.update);
songsRouter.delete('/:songId', songs.remove);

songsRouter.get('/:songId/tracks', parts.listTracks);
songsRouter.post('/:songId/tracks', validate({ body: TrackInput }), parts.createTrack);
songsRouter.get('/:songId/tracks/:id', validate(child), parts.getTrack);
songsRouter.patch('/:songId/tracks/:id', validate({ ...child, body: UpdateTrackBody }), parts.updateTrack);
songsRouter.delete('/:songId/tracks/:id', validate(child), parts.deleteTrack);

songsRouter.get('/:songId/sections', parts.listSections);
songsRouter.post('/:songId/sections', validate({ body: SectionInput }), parts.createSection);
songsRouter.patch('/:songId/sections/:id', validate({ ...child, body: UpdateSectionBody }), parts.updateSection);
songsRouter.delete('/:songId/sections/:id', validate(child), parts.deleteSection);

songsRouter.get('/:songId/cues', parts.listCues);
songsRouter.post('/:songId/cues', validate({ body: CueInput }), parts.createCue);
songsRouter.patch('/:songId/cues/:id', validate({ ...child, body: CueInput.partial() }), parts.updateCue);
songsRouter.delete('/:songId/cues/:id', validate(child), parts.deleteCue);

songsRouter.get('/:songId/arrangement', arr.get);
songsRouter.put('/:songId/arrangement', validate({ body: ArrangementBody }), arr.save);
songsRouter.get('/:songId/versions', arr.listVersions);
songsRouter.post('/:songId/versions', validate({ body: CreateVersionBody }), arr.createVersion);
songsRouter.get('/:songId/versions/:id', validate(child), arr.getVersion);
songsRouter.post('/:songId/versions/:id/restore', validate(child), arr.restore);

songsRouter.get('/:songId/traces', validate({ query: TraceQuery }), traces.list);
songsRouter.post('/:songId/traces', validate({ body: CreateTraceBody }), traces.create);
songsRouter.post('/:songId/traces/share-all', validate({ body: z.object({ isShared: z.boolean().default(true) }) }), traces.shareAll);
songsRouter.patch('/:songId/traces/:id', validate({ ...child, body: UpdateTraceBody }), traces.update);
songsRouter.delete('/:songId/traces/:id', validate(child), traces.remove);
songsRouter.post('/:songId/traces/:id/share', validate(child), traces.share);
songsRouter.post('/:songId/traces/:id/unshare', validate(child), traces.unshare);
songsRouter.get('/:songId/clusters', traces.clusters);

songsRouter.get('/:songId/queue', queue.get);
songsRouter.delete('/:songId/queue', queue.clear);
songsRouter.post('/:songId/queue/items', validate({ body: QueueItemInput }), queue.addItem);
songsRouter.put('/:songId/queue/items/reorder', validate({ body: ReorderBody }), queue.reorder);
songsRouter.patch('/:songId/queue/items/:id', validate({ ...child, body: UpdateQueueItemBody }), queue.updateItem);
songsRouter.delete('/:songId/queue/items/:id', validate(child), queue.deleteItem);
