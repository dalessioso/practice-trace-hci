import type { Instrument } from './types';

/**
 * Fixed member identity: every instrument has a colour AND a shape,
 * so traces stay distinguishable without relying on colour alone.
 */
export const INSTRUMENTS: Record<
  Instrument,
  { label: string; shape: 'circle' | 'square' | 'triangle' | 'diamond' | 'hexagon'; color: string; soft: string }
> = {
  GUITAR: { label: 'Guitar', shape: 'circle', color: 'var(--color-guitar)', soft: 'var(--color-guitar-soft)' },
  BASS: { label: 'Bass', shape: 'square', color: 'var(--color-bass)', soft: 'var(--color-bass-soft)' },
  DRUMS: { label: 'Drums', shape: 'triangle', color: 'var(--color-drums)', soft: 'var(--color-drums-soft)' },
  KEYS: { label: 'Keys', shape: 'diamond', color: 'var(--color-keys)', soft: 'var(--color-keys-soft)' },
  OTHER: { label: 'Other', shape: 'hexagon', color: 'var(--color-other)', soft: 'var(--color-other-soft)' },
};

export const INSTRUMENT_ORDER: Instrument[] = ['GUITAR', 'BASS', 'DRUMS', 'KEYS', 'OTHER'];

export const DIFFICULTIES = [
  { value: 'TIMING', label: 'Timing' },
  { value: 'NOTES', label: 'Notes' },
  { value: 'ENTRANCE', label: 'Entrance' },
  { value: 'TRANSITION', label: 'Transition' },
] as const;

export const difficultyLabel = (d: string | null) => DIFFICULTIES.find((x) => x.value === d)?.label ?? null;
