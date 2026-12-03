import { KIND_LABELS } from './labels'
import { countedTasks } from './taskProgress'
import { pluralize } from './utils'
import { makeZip } from './zip'
import type { MapNode, Project } from '../types'

/** Дата для таблицы: 03.12.2026 14:05 — Excel распознаёт её как дату. */
function formatCell(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function csvCell(value: string): string {
  return /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** CSV для Excel с русской локалью: разделитель «;» и BOM, чтобы кириллица открылась без «кракозябр». */
function toCsv(header: string[], rows: string[][]): string {
  return '﻿' + [header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')
}

type Row = { kind: 'Задача' | 'Комментарий' | 'Событие'; at: string; author: string; text: string; details: string; status: string }

/** Все записи карточки одним списком: задачи, комментарии и события истории. */
function rowsFor(node: MapNode): Row[] {
  const tasks: Row[] = countedTasks(node.data.comments).map((task) => ({
    kind: 'Задача', at: task.createdAt, author: '', text: task.text, details: task.body?.trim() ?? '', status: task.done ? 'Выполнена' : 'Открыта',
  }))
  const notes: Row[] = node.data.notes.map((note) => ({
    kind: 'Комментарий', at: note.createdAt, author: note.author, text: note.text, details: '', status: '',
  }))
  const history: Row[] = node.data.history.map((entry) => ({
    kind: 'Событие', at: entry.at, author: '', text: entry.text, details: '', status: '',
  }))
  // Внутри карточки — от новых к старым, чтобы последнее было сверху.
  return [...tasks, ...notes, ...history].sort((a, b) => b.at.localeCompare(a.at))
}

/**
 * Одна общая таблица: карточки идут в порядке карты, у каждой — её задачи, комментарии и история.
 * Колонка «Запись» позволяет отфильтровать в Excel только задачи или только комментарии.
 */
function combinedCsv(project: Project, nodes: MapNode[]) {
  const counts = { history: 0, tasks: 0, notes: 0 }
  const rows = nodes.flatMap((node) =>
    rowsFor(node).map((row) => {
      if (row.kind === 'Задача') counts.tasks++
      else if (row.kind === 'Комментарий') counts.notes++
      else counts.history++
      return [project.name, node.data.title, KIND_LABELS[node.data.kind], row.kind, formatCell(row.at), row.author, row.text, row.details, row.status]
    }),
  )
  const header = ['Проект', 'Карточка', 'Тип карточки', 'Запись', 'Дата и время', 'Автор', 'Текст', 'Подробности', 'Статус задачи']
  return { counts, csv: toCsv(header, rows) }
}

/** Безопасное имя файла: без символов, запрещённых в Windows и macOS. */
function fileSafe(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'проект'
}

export type ExportCounts = { history: number; tasks: number; notes: number }

/** Собирает архив с одной общей таблицей и скачивает его. Ничего не скачивает, если выгружать нечего. */
function exportArchive(project: Project, nodes: MapNode[], fileName: string): ExportCounts {
  const { counts, csv } = combinedCsv(project, nodes)
  if (counts.history + counts.tasks + counts.notes === 0) return counts

  const blob = makeZip([{ name: fileName.replace(/\.zip$/, '.csv'), content: csv }])
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return counts
}

/** Архив по одной карточке: история, задачи и комментарии. */
export function exportNodeHistory(project: Project, node: MapNode): ExportCounts {
  return exportArchive(project, [node], `${fileSafe(project.name)} — ${fileSafe(node.data.title)}.zip`)
}

/** Архив по всем карточкам проекта. */
export function exportProjectHistory(project: Project): ExportCounts {
  return exportArchive(project, project.nodes, `${fileSafe(project.name)} — история, задачи, комментарии.zip`)
}

/** Текст для уведомления: что попало в архив, или null — если выгружать было нечего. */
export function describeExport(counts: ExportCounts): string | null {
  if (counts.history + counts.tasks + counts.notes === 0) return null
  return `Архив скачан: ${[
    pluralize(counts.history, 'событие', 'события', 'событий'),
    pluralize(counts.tasks, 'задача', 'задачи', 'задач'),
    pluralize(counts.notes, 'комментарий', 'комментария', 'комментариев'),
  ].join(', ')}`
}
