/**
 * Seeds the demo band "The Paper Suns" so the app matches the prototype on first load.
 *
 *   npm run db:seed
 *
 * If SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set, real Supabase Auth accounts are
 * created (or reused) for the four members with password DEMO_PASSWORD, so the deployed
 * app can be signed into as any of them. Otherwise fixed UUIDs are used (local DEV_AUTH).
 * An existing demo band is preserved.
 */
import { PrismaClient, type Instrument, type Prisma } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';
import { durationFor, generateDemoPart } from '../src/lib/music.js';

const prisma = new PrismaClient();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD;

const MEMBERS: { key: string; name: string; instrument: Instrument; uuid: string }[] = [
  { key: 'maya', name: 'Maya', instrument: 'GUITAR', uuid: '00000000-0000-4000-8000-000000000001' },
  { key: 'jordan', name: 'Jordan', instrument: 'BASS', uuid: '00000000-0000-4000-8000-000000000002' },
  { key: 'sam', name: 'Sam', instrument: 'DRUMS', uuid: '00000000-0000-4000-8000-000000000003' },
  { key: 'priya', name: 'Priya', instrument: 'KEYS', uuid: '00000000-0000-4000-8000-000000000004' },
];

const COLD_MORNING_SECTIONS = [
  { name: 'Intro', startBar: 1, endBar: 8 },
  { name: 'Verse 1', startBar: 9, endBar: 24 },
  { name: 'Chorus', startBar: 25, endBar: 40 },
  { name: 'Verse 2', startBar: 41, endBar: 56 },
  { name: 'Bridge', startBar: 57, endBar: 64 },
  { name: 'Final chorus', startBar: 65, endBar: 80 },
];
const SATELLITES_SECTIONS = [
  { name: 'Intro', startBar: 1, endBar: 8 },
  { name: 'Verse 1', startBar: 9, endBar: 24 },
  { name: 'Chorus', startBar: 25, endBar: 40 },
  { name: 'Verse 2', startBar: 41, endBar: 56 },
  { name: 'Outro', startBar: 57, endBar: 72 },
];
const HALF_LIGHT_SECTIONS = [
  { name: 'Intro', startBar: 1, endBar: 4 },
  { name: 'Verse', startBar: 5, endBar: 20 },
  { name: 'Chorus', startBar: 21, endBar: 36 },
  { name: 'Bridge', startBar: 37, endBar: 44 },
  { name: 'Final chorus', startBar: 45, endBar: 64 },
];

type T = [bar: number, beat: number, difficulty?: 'TIMING' | 'NOTES' | 'ENTRANCE' | 'TRANSITION', note?: string];

/** Shared traces for Cold Morning, clustered around bars 55–64 (see clusterService.test.ts). */
const COLD_MORNING_TRACES: Record<string, T[]> = {
  maya: [
    [45, 2, 'NOTES', 'Stretch on the high G'],
    [56, 4, 'TRANSITION'],
    [58, 3, 'TIMING', 'Rushing the syncopation'],
    [61, 1, 'NOTES'],
  ],
  jordan: [
    [43, 1, 'NOTES'],
    [47, 3],
    [55, 2, 'TRANSITION', 'Walk-up into the bridge'],
    [58, 1, 'TIMING'],
    [62, 3],
  ],
  sam: [
    [35, 4, 'TIMING', 'Fill lands late'],
    [56, 4, 'TRANSITION', 'Fill into bridge'],
    [59, 1, 'TIMING'],
    [63, 2],
  ],
  priya: [
    [33, 3, 'NOTES'],
    [57, 1, 'ENTRANCE', 'Pad entrance unclear'],
    [60, 3, 'NOTES'],
    [63, 4, 'TRANSITION'],
  ],
};

async function resolveUserIds(): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if ((url || key || process.env.NODE_ENV === 'production') && (!url || !key)) throw Error('Hosted seeding needs both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  if (!url || !key) {
    for (const m of MEMBERS) ids[m.key] = m.uuid;
    return ids;
  }
  if (!DEMO_PASSWORD || DEMO_PASSWORD.length < 12) throw Error('Set DEMO_PASSWORD to a unique password of 12 or more characters before seeding hosted accounts.');
  const admin = createClient(url, key, { auth: { persistSession: false } });
  const { data: existing } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const m of MEMBERS) {
    const email = `${m.key}@papersuns.demo`;
    const found = existing?.users.find((u) => u.email === email);
    if (found) {
      ids[m.key] = found.id;
      continue;
    }
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { display_name: m.name },
    });
    if (error || !data.user) throw new Error(`Could not create ${email}: ${error?.message}`);
    ids[m.key] = data.user.id;
  }
  console.log('Demo accounts ready.');
  return ids;
}

async function createSong(
  bandId: string,
  title: string,
  bpm: number,
  barCount: number,
  sections: typeof COLD_MORNING_SECTIONS,
  keyRoot: number,
  createdAt: Date,
) {
  const parts: [string, Instrument][] = [
    ['Guitar', 'GUITAR'],
    ['Bass', 'BASS'],
    ['Drums', 'DRUMS'],
    ['Keys', 'KEYS'],
  ];
  return prisma.song.create({
    data: {
      bandId,
      title,
      bpm,
      timeSignature: '4/4',
      barCount,
      durationSec: durationFor(barCount, bpm),
      createdAt,
      sections: { create: sections.map((s, order) => ({ ...s, order })) },
      tracks: {
        create: parts.map(([name, instrument], order) => ({
          name,
          instrument,
          order,
          notes: generateDemoPart(instrument as 'GUITAR', barCount, sections, keyRoot) as unknown as Prisma.InputJsonValue,
        })),
      },
    },
    include: { sections: true, tracks: true },
  });
}

async function main() {
  if (await prisma.band.findUnique({where:{inviteCode:'PAPER5'}})) { console.log('Demo band already exists.'); return; }
  const ids = await resolveUserIds();

  for (const m of MEMBERS) {
    await prisma.user.upsert({
      where: { id: ids[m.key] },
      create: { id: ids[m.key], displayName: m.name, email: `${m.key}@papersuns.demo` },
      update: { displayName: m.name },
    });
  }


  const band = await prisma.band.create({
    data: {
      name: 'The Paper Suns',
      inviteCode: 'PAPER5',
      members: {
        create: MEMBERS.map((m, i) => ({
          userId: ids[m.key],
          instrument: m.instrument,
          role: i === 0 ? 'OWNER' : 'MEMBER',
          joinedAt: new Date(Date.now() - (10 - i) * 86_400_000),
        })),
      },
    },
  });

  const base = Date.now() - 7 * 86_400_000;
  const cold = await createSong(band.id, 'Cold Morning', 104, 80, COLD_MORNING_SECTIONS, 0, new Date(base));
  const sat = await createSong(band.id, 'Satellites', 92, 72, SATELLITES_SECTIONS, 7, new Date(base + 1000));
  await createSong(band.id, 'Half Light', 118, 64, HALF_LIGHT_SECTIONS, 2, new Date(base + 2000));

  // Traces
  let minute = 0;
  for (const [key, traces] of Object.entries(COLD_MORNING_TRACES)) {
    for (const [bar, beat, difficulty, note] of traces) {
      await prisma.practiceTrace.create({
        data: {
          songId: cold.id,
          userId: ids[key],
          bar,
          beat,
          difficulty: difficulty ?? null,
          note: note ?? null,
          isShared: true,
          createdAt: new Date(Date.now() - 2 * 86_400_000 + minute++ * 60_000),
        },
      });
    }
  }
  await prisma.practiceTrace.createMany({
    data: [
      { songId: sat.id, userId: ids.maya, bar: 30, beat: 1, difficulty: 'NOTES', isShared: true },
      { songId: sat.id, userId: ids.priya, bar: 31, beat: 3, isShared: true },
    ],
  });

  // Cues
  await prisma.cue.createMany({
    data: [
      { songId: cold.id, bar: 55, text: 'Watch Sam for the fill count-in', authorId: ids.jordan },
      { songId: cold.id, bar: 57, text: 'Bridge: everyone drop to half volume', authorId: ids.maya },
      { songId: cold.id, bar: 65, text: 'Big ending, hold the last chord', authorId: ids.priya },
    ],
  });

  // Arrangement + first version for every song
  for (const song of [cold, sat]) {
    const sections = await prisma.section.findMany({ where: { songId: song.id }, orderBy: { startBar: 'asc' } });
    const tracks = await prisma.track.findMany({ where: { songId: song.id }, orderBy: { order: 'asc' } });
    const cues = await prisma.cue.findMany({ where: { songId: song.id } });
    const current = {
      sections: sections.map(({ name, startBar, endBar, order }) => ({ name, startBar, endBar, order })),
      tracks: tracks.map(({ id, name, instrument, order }) => ({ id, name, instrument, order })),
      cues: cues.map(({ id, bar, text, authorId }) => ({ id, bar, text, authorId })),
    };
    const snapshot = {
      ...current,
      tracks: tracks.map(({ id, name, instrument, order, notes }) => ({ id, name, instrument, order, notes })),
    };
    await prisma.arrangement.create({
      data: {
        songId: song.id,
        current: current as unknown as Prisma.InputJsonValue,
        versions: {
          create: {
            label: 'Initial arrangement',
            authorId: ids.maya,
            snapshot: snapshot as unknown as Prisma.InputJsonValue,
            createdAt: new Date(base + 60_000),
          },
        },
      },
    });
  }
  const half = await prisma.song.findFirstOrThrow({ where: { bandId: band.id, title: 'Half Light' } });
  const halfSections = await prisma.section.findMany({ where: { songId: half.id } });
  const halfTracks = await prisma.track.findMany({ where: { songId: half.id } });
  await prisma.arrangement.create({
    data: {
      songId: half.id,
      current: {
        sections: halfSections.map(({ name, startBar, endBar, order }) => ({ name, startBar, endBar, order })),
        tracks: halfTracks.map(({ id, name, instrument, order }) => ({ id, name, instrument, order })),
        cues: [],
      } as unknown as Prisma.InputJsonValue,
    },
  });

  // Loop queue with one starter item
  await prisma.loopQueue.create({
    data: {
      bandId: band.id,
      songId: cold.id,
      items: {
        create: [{ startBar: 55, endBar: 64, tempoPercent: 80, repetitions: 4, order: 0, label: 'Verse 2 into Bridge' }],
      },
    },
  });

  console.log(`Seeded "${band.name}" (invite code ${band.inviteCode}) with 3 songs.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
