/**
 * State that lives outside any screen. An AI job started on one tab keeps running, and keeps writing here,
 * when the person moves to another tab; the screen shows the current state again when they come back.
 * Keys carry the plan id, so one plan's AI work never shows on another plan.
 */
import { useCallback, useSyncExternalStore } from 'react';

const store = new Map<string, unknown>();
const subs = new Map<string, Set<() => void>>();

export function usePersist<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const subscribe = useCallback(
    (cb: () => void) => {
      let set = subs.get(key);
      if (!set) subs.set(key, (set = new Set()));
      set.add(cb);
      return () => {
        set.delete(cb);
      };
    },
    [key]
  );
  const get = () => {
    if (!store.has(key)) store.set(key, initial);
    return store.get(key) as T;
  };
  const value = useSyncExternalStore(subscribe, get);
  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      const prev = (store.has(key) ? store.get(key) : initial) as T;
      const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
      store.set(key, next);
      subs.get(key)?.forEach((f) => f());
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  );
  return [value, set];
}

/** A flag shared the same way, for "stop" buttons that must reach a job started by an earlier screen. */
export function persistFlag(key: string) {
  return {
    get current() {
      return store.get(`flag:${key}`) === true;
    },
    set current(v: boolean) {
      store.set(`flag:${key}`, v);
    },
  };
}
