import { isWorkKind } from './labels'
import type { MapNodeData, NodeComment, StageStatus } from '../types'

/** Задачи, которые считаются: пустые (только что созданные «+») не учитываем. */
export function countedTasks(comments: NodeComment[]): NodeComment[] {
  return comments.filter((comment) => comment.text.trim() !== '' || Boolean(comment.body?.trim()))
}

export function taskStats(comments: NodeComment[]): { done: number; total: number } {
  const tasks = countedTasks(comments)
  return { done: tasks.filter((task) => task.done).length, total: tasks.length }
}

/**
 * Прогресс карточки = доля выполненных задач. Статус этапа подстраивается:
 * всё выполнено → «Готово», начали → «В работе». «Заблокирован» не трогаем, пока не всё готово.
 * Без задач прогресс остаётся ручным.
 */
export function syncTaskProgress(data: MapNodeData): MapNodeData {
  const { done, total } = taskStats(data.comments)
  if (total === 0) return data

  const progress = Math.round((done / total) * 100)
  let status: StageStatus = data.status
  if (isWorkKind(data.kind)) {
    if (progress === 100) status = 'done'
    else if (status === 'done' || (status === 'planned' && done > 0)) status = 'in_progress'
  }
  if (progress === data.progress && status === data.status) return data
  return { ...data, progress, status }
}
