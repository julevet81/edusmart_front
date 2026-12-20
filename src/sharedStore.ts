import { useSyncExternalStore } from 'react'

/**
 * Tiny store shared by every module that needs the same demo data.
 * Passing a storage key keeps the demo consistent across dashboard and portal routes.
 */
export function createSharedStore<T>(initial: T, storageKey?: string) {
  function read(): T {
    if (!storageKey) return initial
    try {
      const raw = window.localStorage.getItem(storageKey)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  }

  let state = read()
  const listeners = new Set<() => void>()

  function getSnapshot() {
    return state
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }

  function set(next: T | ((current: T) => T)) {
    const value = typeof next === 'function' ? (next as (current: T) => T)(state) : next
    if (value === state) return
    state = value
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(value))
      } catch {
        /* storage can be disabled or full; the in-memory store still works */
      }
    }
    listeners.forEach((listener) => listener())
  }

  function useStore() {
    return useSyncExternalStore(subscribe, getSnapshot)
  }

  return { getSnapshot, set, useStore }
}
