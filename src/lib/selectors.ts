import type { MapNode, Project } from '../types'

export type DeadlineRef = {
  project: Project
  node: MapNode
  date: string
}

export type CommentRef = {
  project: Project
  node: MapNode
  commentId: string
  text: string
  done: boolean
}

/** Все комментарии узлов всех проектов с контекстом. */
export function collectComments(projects: Project[]): CommentRef[] {
  return projects.flatMap((project) =>
    project.nodes.flatMap((node) =>
      node.data.comments.map((comment) => ({
        project,
        node,
        commentId: comment.id,
        text: comment.text,
        done: comment.done,
      })),
    ),
  )
}

export function upcomingDeadlines(projects: Project[]): DeadlineRef[] {
  return projects
    .flatMap((project) =>
      project.nodes
        .filter((node) => node.data.dueDate && node.data.kind !== 'end' && node.data.kind !== 'start')
        .map((node) => ({ project, node, date: node.data.dueDate })),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
}
