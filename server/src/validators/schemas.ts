/** zod request schemas shared by routes. */
import { z } from 'zod';

export const InstrumentEnum = z.enum(['GUITAR', 'BASS', 'DRUMS', 'KEYS', 'OTHER']);
export const DifficultyEnum = z.enum(['TIMING', 'NOTES', 'ENTRANCE', 'TRANSITION']);

const id = z.string().min(1).max(64);
export const BandParams = z.object({ bandId: id });
export const SongParams = z.object({ songId: id });
export const SongChildParams = z.object({ songId: id, id });
export const MemberParams = z.object({ bandId: id, memberId: id });

export const CreateBandBody = z.object({
  name: z.string().trim().min(1, 'Band name is required').max(80),
  instrument: InstrumentEnum.default('OTHER'),
});
export const JoinBandBody = z.object({
  inviteCode: z.string().trim().min(4, 'Invite code is too short').max(16).toUpperCase(),
  instrument: InstrumentEnum.default('OTHER'),
});
export const UpdateBandBody = z.object({ name: z.string().trim().min(1).max(80) });
export const UpdateMemberBody = z.object({ instrument: InstrumentEnum });
export const UpdateProfileBody = z.object({ displayName: z.string().trim().min(1).max(60) });

export const NoteSchema = z.object({
  bar: z.number().int().min(1),
  beat: z.number().min(0).max(32),
  midi: z.number().int().min(0).max(127),
  duration: z.number().positive().max(64),
  velocity: z.number().min(0).max(1).default(0.8),
});

const timeSig = z.string().regex(/^\d{1,2}\/(1|2|4|8|16)$/, 'Time signature like 4/4');

export const SectionInput = z
  .object({
    name: z.string().trim().min(1, 'Section name is required').max(40),
    startBar: z.number().int().min(1),
    endBar: z.number().int().min(1),
    order: z.number().int().min(0).optional(),
  })
  .refine((s) => s.endBar >= s.startBar, { message: 'End bar must be on or after start bar' });

export const TrackInput = z.object({
  name: z.string().trim().min(1).max(60),
  instrument: InstrumentEnum,
  notes: z.array(NoteSchema).max(50_000).default([]),
  order: z.number().int().min(0).optional(),
});

export const CreateSongBody = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100),
  bpm: z.number().int().min(20).max(300),
  timeSignature: timeSig.default('4/4'),
  barCount: z.number().int().min(1).max(2000),
  durationSec: z.number().int().min(1).max(60 * 60).optional(),
  tracks: z.array(TrackInput).max(32).default([]),
  sections: z.array(SectionInput).max(100).default([]),
});
export const UpdateSongBody = z
  .object({
    title: z.string().trim().min(1).max(100),
    bpm: z.number().int().min(20).max(300),
    timeSignature: timeSig,
  })
  .partial();

export const UpdateTrackBody = z
  .object({
    name: z.string().trim().min(1).max(60),
    instrument: InstrumentEnum,
    notes: z.array(NoteSchema).max(50_000),
    order: z.number().int().min(0),
  })
  .partial();

export const UpdateSectionBody = z
  .object({
    name: z.string().trim().min(1).max(40),
    startBar: z.number().int().min(1),
    endBar: z.number().int().min(1),
    order: z.number().int().min(0),
  })
  .partial();

export const CueInput = z.object({
  bar: z.number().int().min(1),
  text: z.string().trim().min(1, 'Cue text is required').max(200),
});

export const ArrangementBody = z.object({
  sections: z.array(SectionInput).max(100),
  tracks: z
    .array(
      z.object({
        id: id,
        name: z.string().trim().min(1).max(60),
        instrument: InstrumentEnum,
        order: z.number().int().min(0).optional(),
      }),
    )
    .max(32),
  cues: z.array(CueInput.extend({ id: id.optional() })).max(500),
  label: z.string().trim().max(80).optional(),
});

export const CreateVersionBody = z.object({
  label: z.string().trim().min(1, 'Give the version a label').max(80),
});

export const CreateTraceBody = z.object({
  bar: z.number().int().min(1),
  beat: z.number().int().min(1).max(16),
  difficulty: DifficultyEnum.nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
  isShared: z.boolean().default(false),
});
export const UpdateTraceBody = z
  .object({
    difficulty: DifficultyEnum.nullable(),
    note: z.string().trim().max(500).nullable(),
    isShared: z.boolean(),
    bar: z.number().int().min(1),
    beat: z.number().int().min(1).max(16),
  })
  .partial();
export const TraceQuery = z.object({
  scope: z.enum(['mine', 'shared']).default('mine'),
});

export const QueueItemInput = z
  .object({
    startBar: z.number().int().min(1),
    endBar: z.number().int().min(1),
    tempoPercent: z.number().int().min(50).max(150).default(100),
    repetitions: z.number().int().min(1).max(50).default(4),
    label: z.string().trim().max(80).nullable().optional(),
  })
  .refine((s) => s.endBar >= s.startBar, { message: 'End bar must be on or after start bar' });
export const UpdateQueueItemBody = z
  .object({
    startBar: z.number().int().min(1),
    endBar: z.number().int().min(1),
    tempoPercent: z.number().int().min(50).max(150),
    repetitions: z.number().int().min(1).max(50),
    label: z.string().trim().max(80).nullable(),
  })
  .partial();
export const ReorderBody = z.object({ ids: z.array(id).min(1).max(200) });
