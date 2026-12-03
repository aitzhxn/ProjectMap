import { useSyncExternalStore } from 'react'

/** Профиль того, кто работает с картой: подписывает комментарии и становится ответственным за новые этапы. */
export type Profile = { name: string; role: string }

const KEY = 'project-map:profile'
const DEFAULT_PROFILE: Profile = { name: 'Алексей Морозов', role: 'Менеджер проектов' }

function load(): Profile {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Profile> | null
    if (raw && typeof raw.name === 'string' && raw.name.trim()) {
      return { name: raw.name.trim(), role: typeof raw.role === 'string' ? raw.role.trim() : '' }
    }
  } catch {
    // Повреждённая запись — берём профиль по умолчанию.
  }
  return DEFAULT_PROFILE
}

let current = load()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function getProfile(): Profile {
  return current
}

export function saveProfile(profile: Profile): void {
  current = { name: profile.name.trim(), role: profile.role.trim() }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Не сохранилось в браузере — профиль всё равно действует до перезагрузки.
  }
  notify()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // Профиль поменяли в другой вкладке — подхватываем.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return
    current = load()
    notify()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useProfile(): Profile {
  return useSyncExternalStore(subscribe, getProfile, getProfile)
}
