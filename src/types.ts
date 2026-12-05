import type { Edge, Node } from '@xyflow/react'

export type NodeKind =
  | 'start'
  | 'end'
  | 'terminator'
  | 'project'
  | 'status'
  | 'stage'
  | 'subprocess'
  | 'checkpoint'
  | 'decision'
  | 'data'
  | 'preparation'
  | 'connector'
  | 'comment'
export type NodeShape = 'rounded' | 'square' | 'circle'
export type NodeTone = 'violet' | 'blue' | 'green' | 'orange' | 'gray' | 'red'
export type StageStatus = 'planned' | 'in_progress' | 'done' | 'blocked'
export type ProjectStatus = 'active' | 'paused' | 'done'
export type ProjectTab = 'map' | 'timeline' | 'documents'

export type NodeComment = {
  id: string
  text: string
  /** Подробное описание задачи: заметки, шаги, ссылки — любой длины. */
  body?: string
  done: boolean
  createdAt: string
}

/** Комментарий к карточке: обсуждение и заметки, без галочек и без влияния на прогресс. */
export type NodeNote = {
  id: string
  text: string
  author: string
  createdAt: string
  editedAt?: string
}

/** Направление схемы: слева направо или сверху вниз (как в ГОСТ 19.701). */
export type MapLayout = 'horizontal' | 'vertical'

export type HistoryEntry = {
  id: string
  text: string
  at: string
}

export type MapNodeData = {
  title: string
  kind: NodeKind
  shape: NodeShape
  tone: NodeTone
  status: StageStatus
  progress: number
  startDate: string
  dueDate: string
  assignee: string
  description: string
  result: string
  comments: NodeComment[]
  notes: NodeNote[]
  history: HistoryEntry[]
}

export type MapNode = Node<MapNodeData, 'mapNode'>

export type ProjectDocument = {
  id: string
  title: string
  url: string
  addedAt: string
}

export type Project = {
  id: string
  name: string
  code: string
  tone: NodeTone
  status: ProjectStatus
  createdAt: string
  nodes: MapNode[]
  edges: Edge[]
  documents: ProjectDocument[]
  layout?: MapLayout
  /** Фото проекта: сжатое изображение (data URL). Если его нет, показывается плитка с кодом. */
  cover?: string
}
