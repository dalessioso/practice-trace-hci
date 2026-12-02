/** API response shapes (mirrors the Prisma models returned by the server). */
export type Instrument = 'GUITAR' | 'BASS' | 'DRUMS' | 'KEYS' | 'OTHER';
export type Difficulty = 'TIMING' | 'NOTES' | 'ENTRANCE' | 'TRANSITION';

export type User = { id: string; displayName: string; email: string };

export type BandMember = {
  id: string;
  userId: string;
  bandId: string;
  instrument: Instrument;
  role: 'OWNER' | 'MEMBER';
  user: User;
};

export type Band = { id: string; name: string; inviteCode: string; members: BandMember[] };

export type Section = { id?: string; name: string; startBar: number; endBar: number; order?: number };

export type Note = { bar: number; beat: number; midi: number; duration: number; velocity: number };

export type Track = { id: string; songId: string; name: string; instrument: Instrument; notes: Note[]; order: number };

export type Cue = { id: string; songId: string; bar: number; text: string; authorId: string; author?: { id: string; displayName: string } };

export type SongSummary = {
  id: string;
  bandId: string;
  title: string;
  bpm: number;
  timeSignature: string;
  barCount: number;
  durationSec: number;
  sections: Section[];
  stats: { sharedTraceCount: number; memberCount: number };
};

export type Song = Omit<SongSummary, 'stats'> & {
  tracks: Track[];
  cues: Cue[];
  midiFileUrl: string | null;
  midiDownloadUrl?: string | null;
};

export type Trace = {
  id: string;
  songId: string;
  userId: string;
  bar: number;
  beat: number;
  difficulty: Difficulty | null;
  note: string | null;
  isShared: boolean;
  createdAt: string;
  user: { id: string; displayName: string };
};

export type Cluster = {
  startBar: number;
  endBar: number;
  memberCount: number;
  traceCount: number;
  memberIds: string[];
  name: string;
  kind: 'transition' | 'phrase';
  sectionName: string | null;
};

export type QueueItem = {
  id: string;
  startBar: number;
  endBar: number;
  tempoPercent: number;
  repetitions: number;
  order: number;
  label: string | null;
};
export type LoopQueue = { id: string; bandId: string; songId: string; items: QueueItem[] };

export type VersionSummary = { id: string; label: string; createdAt: string; author: { id: string; displayName: string } };
export type ArrangementSnapshot = {
  sections: Section[];
  tracks: { id: string; name: string; instrument: Instrument; order: number; notes?: Note[] }[];
  cues: { id: string; bar: number; text: string; authorId: string }[];
};
export type Version = VersionSummary & { snapshot: ArrangementSnapshot };

export type PresenceMember = { userId: string; displayName: string; instrument: Instrument; page: string; songId?: string };
