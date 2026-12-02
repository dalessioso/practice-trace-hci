/**
 * /api/bands — bands, membership and band-scoped songs.
 *
 * GET    /bands                         list my bands
 * POST   /bands                         create band (caller becomes OWNER)
 * POST   /bands/join                    join by invite code
 * GET    /bands/:bandId                 band with members
 * PATCH  /bands/:bandId                 rename (owner)
 * POST   /bands/:bandId/invite/rotate   new invite code (owner)
 * PATCH  /bands/:bandId/members/:memberId   update instrument (self or owner)
 * DELETE /bands/:bandId/members/:memberId   leave / remove member
 * GET    /bands/:bandId/songs           list songs with trace stats
 * POST   /bands/:bandId/songs           create song (JSON or multipart MIDI upload)
 * GET|PATCH|DELETE /bands/:bandId/songs/:songId
 */
import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import * as c from '../controllers/bandController.js';
import * as songs from '../controllers/songController.js';
import { validate } from '../middleware/validate.js';
import { requireBandMember, requireOwner, requireSongMember } from '../middleware/membership.js';
import { badRequest } from '../lib/httpError.js';
import {
  BandParams,
  CreateBandBody,
  JoinBandBody,
  MemberParams,
  SongParams,
  UpdateBandBody,
  UpdateMemberBody,
  UpdateSongBody,
} from '../validators/schemas.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/\.midi?$/i.test(file.originalname)) cb(null, true);
    else cb(badRequest('Only .mid / .midi files are accepted'));
  },
});

export const bandsRouter = Router();

bandsRouter.get('/', c.list);
bandsRouter.post('/', validate({ body: CreateBandBody }), c.create);
bandsRouter.post('/join', validate({ body: JoinBandBody }), c.join);

bandsRouter.get('/:bandId', validate({ params: BandParams }), requireBandMember, c.get);
bandsRouter.patch('/:bandId', validate({ params: BandParams, body: UpdateBandBody }), requireBandMember, requireOwner, c.rename);
bandsRouter.post('/:bandId/invite/rotate', validate({ params: BandParams }), requireBandMember, requireOwner, c.rotateInvite);
bandsRouter.patch('/:bandId/members/:memberId', validate({ params: MemberParams, body: UpdateMemberBody }), requireBandMember, c.updateMember);
bandsRouter.delete('/:bandId/members/:memberId', validate({ params: MemberParams }), requireBandMember, c.removeMember);

bandsRouter.get('/:bandId/songs', validate({ params: BandParams }), requireBandMember, songs.list);
bandsRouter.post('/:bandId/songs', validate({ params: BandParams }), requireBandMember, upload.single('file'), songs.create);

const BandSongParams = BandParams.merge(SongParams);
const sameBand: RequestHandler = (req, _res, next) => {
  if (req.song!.bandId !== req.params.bandId) throw badRequest('Song is not in this band');
  next();
};
bandsRouter.get('/:bandId/songs/:songId', validate({ params: BandSongParams }), requireSongMember, sameBand, songs.get);
bandsRouter.patch('/:bandId/songs/:songId', validate({ params: BandSongParams, body: UpdateSongBody }), requireSongMember, sameBand, songs.update);
bandsRouter.delete('/:bandId/songs/:songId', validate({ params: BandSongParams }), requireSongMember, sameBand, songs.remove);

