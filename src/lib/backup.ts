import { parseProjects } from '../store/storage'
import type { Project } from '../types'

const APP_ID = 'project-map'
const LAST_BACKUP_KEY = 'project-map:last-backup'

type BackupFile = { app: typeof APP_ID; version: 3; exportedAt: string; projects: Project[] }

/** Скачивает все проекты одним JSON-файлом и запоминает дату копии. */
export function downloadBackup(projects: Project[]): void {
  const now = new Date()
  const backup: BackupFile = { app: APP_ID, version: 3, exportedAt: now.toISOString(), projects }
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const pad = (value: number) => String(value).padStart(2, '0')
  link.href = url
  link.download = `project-map-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, now.toISOString())
  } catch {
    // Дата копии — подсказка, без неё всё работает.
  }
}

export function lastBackupAt(): string | null {
  try {
    return window.localStorage.getItem(LAST_BACKUP_KEY)
  } catch {
    return null
  }
}

/** Читает файл копии. Бросает ошибку с понятным текстом, если файл не подходит. */
export async function readBackup(file: File): Promise<{ projects: Project[]; exportedAt?: string }> {
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('Файл не похож на резервную копию: это не JSON.')
  }

  // Принимаем и наш формат, и «голый» массив проектов (так данные лежат в localStorage).
  const record = parsed as Partial<BackupFile> | null
  const list = Array.isArray(parsed) ? parsed : Array.isArray(record?.projects) ? record.projects : null
  if (!list) throw new Error('В файле нет проектов Project Map.')

  const projects = parseProjects(list)
  if (projects.length === 0) throw new Error('В файле нет ни одного проекта.')
  return { projects, exportedAt: Array.isArray(parsed) ? undefined : record?.exportedAt }
}
