import { isWorkKind } from './labels'
import type { MapNode, Project } from '../types'

const DAY_MS = 86_400_000

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function toIsoDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayIso(): string {
  return toIsoDay(new Date())
}

/** Возвращает время начала дня (локальное) для ISO-даты `YYYY-MM-DD` или null. */
export function parseDay(iso: string): number | null {
  if (!iso) return null
  const time = Date.parse(`${iso}T00:00:00`)
  return Number.isNaN(time) ? null : time
}

export function dayDiff(from: number, to: number): number {
  return Math.round((to - from) / DAY_MS)
}

export function formatDay(iso: string): string {
  const time = parseDay(iso)
  if (time === null) return '—'
  return new Date(time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function isOverdue(dueIso: string, done: boolean): boolean {
  const due = parseDay(dueIso)
  const today = parseDay(todayIso())
  return !done && due !== null && today !== null && due < today
}

export function projectProgress(project: Project): number {
  const stages = project.nodes.filter((node) => isWorkKind(node.data.kind))
  if (stages.length === 0) return 0
  const total = stages.reduce((sum, node) => sum + node.data.progress, 0)
  return Math.round(total / stages.length)
}

export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
  return letters || '?'
}

export function makeCode(name: string): string {
  return name.trim().split(/\s+/).map((word) => word[0] ?? '').join('').slice(0, 2).toUpperCase() || 'NP'
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function pluralize(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} ${one}`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} ${few}`
  return `${count} ${many}`
}

export function stageNodes(nodes: MapNode[]): MapNode[] {
  return nodes
    .filter((node) => isWorkKind(node.data.kind))
    .sort((a, b) => a.position.x - b.position.x)
}
