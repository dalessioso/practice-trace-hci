import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../lib/httpError.js';
import { toUser } from '../sockets/realtime.js';

export const takesRouter = Router();
const upload = multer({ limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 } });
const metadata = {
  id: true,
  durationMs: true,
  sectionName: true,
  instrument: true,
  bar: true,
  createdAt: true,
} as const;

// Take audio stays private even if the player shares the practice marker.
takesRouter.get('/', async (req, res) => {
  res.json(
    await prisma.practiceTake.findMany({
      where: { songId: req.song!.id, userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      select: metadata,
    }),
  );
});

takesRouter.post('/', upload.single('audio'), async (req, res) => {
  const song = req.song!;
  const data = z
    .object({
      bar: z.coerce.number().int().min(1).max(song.barCount),
      durationMs: z.coerce.number().int().min(1).max(125000),
    })
    .safeParse(req.body);
  const file = req.file;
  if (!data.success || !file?.size || !/^audio\/(webm|ogg|mp4)(;|$)/i.test(file.mimetype))
    throw badRequest('Choose a recorded take of up to two minutes.');
  const { bar, durationMs } = data.data;
  const section = await prisma.section.findFirst({
    where: { songId: song.id, startBar: { lte: bar }, endBar: { gte: bar } },
  });
  const location = { songId: song.id, userId: req.user!.id, bar };
  const [result] = await prisma.$transaction([
    prisma.practiceTake.create({
      data: {
        ...location,
        instrument: req.membership!.instrument,
        sectionName: section?.name ?? 'Unsectioned',
        durationMs,
        mime: file.mimetype,
        audio: new Uint8Array(file.buffer),
      },
      select: metadata,
    }),
    prisma.practiceTrace.create({ data: { ...location, beat: 1 } }),
  ]);
  toUser(req.user!.id, 'trace:created', {
    songId: song.id,
    actorId: req.user!.id,
    bandId: song.bandId,
  });
  res.status(201).json(result);
});

takesRouter.get('/:id/audio', async (req, res) => {
  const take = await prisma.practiceTake.findFirst({
    where: { id: String(req.params.id), userId: req.user!.id, songId: req.song!.id },
    select: { audio: true, mime: true },
  });
  if (!take) throw notFound('Take');
  res.set('Cache-Control', 'private, no-store').type(take.mime).send(Buffer.from(take.audio));
});
