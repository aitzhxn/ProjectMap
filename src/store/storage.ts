import type { Edge } from '@xyflow/react'
import { buildSeedProjects } from '../data/seed'
import { syncTaskProgress } from '../lib/taskProgress'
import { nowIso } from '../lib/utils'
import type { MapNode, MapNodeData, NodeComment, Project } from '../types'

// Ключ не меняем: старые сохранения переносятся миграцией, а не сбрасываются.
export const STORAGE_KEY = 'project-map:v3'

export type LoadResult = { projects: Project[]; warning?: string }

type LegacyTask = { id: string; title: string; done: boolean }
type LegacyComment = { id: string; text: string; done: boolean; nodeId?: string; createdAt: string }
type RawNode = { id: string; position: { x: number; y: number }; data: Partial<MapNodeData> & { tasks?: LegacyTask[] } }
type RawProject = Partial<Omit<Project, 'nodes' | 'edges'>> & {
  id: string
  name: string
  nodes?: RawNode[]
  edges?: Edge[]
  comments?: LegacyComment[]
}

function isRawProject(value: unknown): value is RawProject {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return typeof candidate.id === 'string' && typeof candidate.name === 'string'
}

/** Переносит старые задачи и комментарии уровня проекта в комментарии узлов и приводит запись к текущей модели. */
function normalizeProject(raw: RawProject): Project {
  const legacyComments = Array.isArray(raw.comments) ? raw.comments : []
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : []
  const fallbackNodeId = rawNodes.find((node) => node.data?.kind === 'project')?.id ?? rawNodes[0]?.id

  const nodes: MapNode[] = rawNodes.map((node) => {
    const data: Partial<MapNodeData> & { tasks?: LegacyTask[] } = { ...node.data }
    const tasks = Array.isArray(data.tasks) ? data.tasks : []
    delete data.tasks

    const existing: NodeComment[] = Array.isArray(data.comments) ? data.comments : []
    const fromTasks: NodeComment[] = tasks.map((task) => ({ id: task.id, text: task.title, done: task.done, createdAt: nowIso() }))
    const fromComments: NodeComment[] = legacyComments
      .filter((comment) => (comment.nodeId ?? fallbackNodeId) === node.id)
      .map((comment) => ({ id: comment.id, text: comment.text, done: comment.done, createdAt: comment.createdAt }))

    return {
      id: node.id,
      type: 'mapNode',
      position: node.position,
      // Прогресс карточек с задачами всегда соответствует выполненным задачам.
      data: syncTaskProgress({
        ...(data as MapNodeData),
        // Пустые задачи (созданные «+», но не заполненные) не храним.
        comments: [...existing, ...fromTasks, ...fromComments].filter((comment) => comment.text.trim() !== '' || Boolean(comment.body?.trim())),
        notes: Array.isArray(data.notes) ? data.notes.filter((note) => note.text?.trim()) : [],
        history: Array.isArray(data.history) ? data.history : [],
      }),
    }
  })

  return {
    id: raw.id,
    name: raw.name,
    code: raw.code || raw.name.slice(0, 2).toUpperCase(),
    tone: raw.tone ?? 'violet',
    status: raw.status ?? 'active',
    createdAt: raw.createdAt ?? nowIso(),
    nodes,
    edges: Array.isArray(raw.edges) ? raw.edges : [],
    documents: Array.isArray(raw.documents) ? raw.documents : [],
    layout: raw.layout === 'vertical' ? 'vertical' : 'horizontal',
    cover: typeof raw.cover === 'string' && raw.cover.startsWith('data:image/') ? raw.cover : undefined,
  }
}

/** Приводит сырые данные (из хранилища или файла копии) к текущей модели, пропуская мусор. */
export function parseProjects(list: unknown[]): Project[] {
  return list.filter(isRawProject).map(normalizeProject)
}

export function loadProjects(): LoadResult {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return {
      projects: buildSeedProjects(),
      warning: 'Браузер не даёт доступ к хранилищу. Изменения не сохранятся после перезагрузки.',
    }
  }

  if (raw === null) return { projects: buildSeedProjects() }

  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) throw new Error('Ожидался массив проектов')
    return { projects: parseProjects(parsed) }
  } catch (error) {
    console.error('Не удалось прочитать сохранённые проекты.', error)
    return {
      projects: buildSeedProjects(),
      warning: 'Сохранённые данные повреждены. Загружены примеры проектов.',
    }
  }
}

export function saveProjects(projects: Project[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
    return true
  } catch (error) {
    console.error('Не удалось сохранить проекты.', error)
    return false
  }
}
