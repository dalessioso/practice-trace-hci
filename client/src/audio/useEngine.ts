import { useSyncExternalStore } from 'react';
import { engine, type EngineState } from './engine';

/** Subscribe to a slice of engine state. Return primitives from `selector` to avoid extra renders. */
export function useEngine<T>(selector: (s: EngineState) => T): T {
  const getSnapshot = () => selector(engine.getState());
  return useSyncExternalStore(engine.subscribe, getSnapshot, getSnapshot);
}
