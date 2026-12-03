import { useMemo, useSyncExternalStore } from 'react'
import type { ProjectTab } from '../types'

export type Route =
  | { page: 'overview' }
  | { page: 'projects' }
  | { page: 'project'; projectId: string; tab: ProjectTab }
  | { page: 'calendar' }
  | { page: 'settings' }

const TABS: ProjectTab[] = ['map', 'timeline', 'documents']

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#/, '').split('/').filter(Boolean).map(safeDecode)
  switch (parts[0]) {
    case 'projects': {
      if (!parts[1]) return { page: 'projects' }
      const tab = TABS.find((item) => item === parts[2]) ?? 'map'
      return { page: 'project', projectId: parts[1], tab }
    }
    case 'calendar':
      return { page: 'calendar' }
    case 'settings':
      return { page: 'settings' }
    default:
      return { page: 'overview' }
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '')
  return useMemo(() => parseRoute(hash), [hash])
}

/** Путь вида `/projects/abc/map`. Внутри приложения используется hash-роутинг. */
export function navigate(path: string): void {
  window.location.hash = path
}

export function projectPath(projectId: string, tab: ProjectTab = 'map'): string {
  return `/projects/${encodeURIComponent(projectId)}/${tab}`
}
