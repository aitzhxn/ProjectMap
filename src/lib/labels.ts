import type { NodeKind, NodeShape, NodeTone, ProjectStatus, ProjectTab, StageStatus } from '../types'

export const CURRENT_USER = 'Алексей Морозов'
export const CURRENT_USER_ROLE = 'Менеджер проектов'

export const KIND_LABELS: Record<NodeKind, string> = {
  start: 'Старт',
  end: 'Финиш',
  terminator: 'Терминатор',
  project: 'Проект',
  status: 'Статус',
  stage: 'Этап',
  checkpoint: 'Веха',
  decision: 'Решение',
  data: 'Данные',
  subprocess: 'Подпроцесс',
  preparation: 'Подготовка',
  connector: 'Соединитель',
  comment: 'Комментарий',
}
export const KIND_OPTIONS: NodeKind[] = [
  'stage',
  'terminator',
  'subprocess',
  'data',
  'decision',
  'preparation',
  'connector',
  'comment',
  'checkpoint',
  'status',
  'project',
  'start',
  'end',
]

/** Узлы с работой: у них есть сроки, ответственный и прогресс — они считаются в прогрессе проекта. */
export function isWorkKind(kind: NodeKind): boolean {
  return kind === 'stage' || kind === 'subprocess'
}

export const STAGE_STATUS_LABELS: Record<StageStatus, string> = {
  planned: 'Запланирован',
  in_progress: 'В работе',
  done: 'Завершён',
  blocked: 'Заблокирован',
}
export const STAGE_STATUS_TONE: Record<StageStatus, NodeTone> = {
  planned: 'gray',
  in_progress: 'blue',
  done: 'green',
  blocked: 'red',
}
export const STAGE_STATUS_OPTIONS: StageStatus[] = ['planned', 'in_progress', 'done', 'blocked']

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: 'Активен',
  paused: 'На паузе',
  done: 'Завершён',
}
export const PROJECT_STATUS_OPTIONS: ProjectStatus[] = ['active', 'paused', 'done']

export const SHAPE_LABELS: Record<NodeShape, string> = {
  rounded: 'Скругл.',
  square: 'Квадрат',
  circle: 'Овал',
}
export const SHAPE_OPTIONS: NodeShape[] = ['rounded', 'square', 'circle']

export const TONE_COLORS: Record<NodeTone, string> = {
  violet: '#7c3aed',
  blue: '#3b82f6',
  green: '#10b981',
  orange: '#f59e0b',
  gray: '#8b93a7',
  red: '#ef4444',
}
export const TONE_LABELS: Record<NodeTone, string> = {
  violet: 'Фиолетовый',
  blue: 'Синий',
  green: 'Зелёный',
  orange: 'Оранжевый',
  gray: 'Серый',
  red: 'Красный',
}
export const TONE_OPTIONS: NodeTone[] = ['violet', 'blue', 'green', 'orange', 'gray', 'red']

export const PROJECT_TABS: { id: ProjectTab; label: string }[] = [
  { id: 'map', label: 'Карта' },
  { id: 'timeline', label: 'Хронология' },
  { id: 'documents', label: 'Документы' },
]
