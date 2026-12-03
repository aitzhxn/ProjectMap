import { useSyncExternalStore } from 'react'

/** Тема интерфейса: светлая, тёмная или как в системе. */
export type ThemeMode = 'light' | 'dark' | 'system'

const KEY = 'project-map:theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')

function load(): ThemeMode {
  try {
    const value = window.localStorage.getItem(KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // Нет доступа к хранилищу — по умолчанию светлая.
  }
  return 'light'
}

let mode = load()
const listeners = new Set<() => void>()

function resolved(): 'light' | 'dark' {
  return mode === 'system' ? (media.matches ? 'dark' : 'light') : mode
}

/** Ставит data-theme на <html>: от него зависят все цвета в CSS. */
function apply() {
  document.documentElement.dataset.theme = resolved()
}

apply()
// Система переключилась на тёмную/светлую — подстраиваемся, если выбрано «Как в системе».
media.addEventListener('change', () => {
  if (mode !== 'system') return
  apply()
  listeners.forEach((listener) => listener())
})
// Печать и PDF всегда в светлой теме: тёмные карточки на белой бумаге выглядят плохо.
window.addEventListener('beforeprint', () => {
  document.documentElement.dataset.theme = 'light'
})
window.addEventListener('afterprint', apply)

export function setThemeMode(next: ThemeMode): void {
  mode = next
  try {
    window.localStorage.setItem(KEY, next)
  } catch {
    // Не сохранилось — тема всё равно действует до перезагрузки.
  }
  apply()
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, () => mode, () => mode)
}
