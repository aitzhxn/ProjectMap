import type { Edge, EdgeChangeset, NodeChangeset } from '@xyflow/react'
import { applyEdgeChanges, applyNodeChanges } from '@xyflow/system'
import { STAGE_STATUS_LABELS } from '../lib/labels'
import { syncTaskProgress } from '../lib/taskProgress'
import { nowIso, uid } from '../lib/utils'
import type { MapLayout, MapNode, MapNodeData, NodeComment, NodeKind, Project, ProjectDocument, ProjectStatus } from '../types'
import { alignProject } from './layout'
import { X_STEP, Y_ROW, makeEdge, makeNode, makeNodeData } from './factories'

/** Настройки проекта, которые меняет пользователь. cover: null — убрать фото. */
export type ProjectPatch = Partial<Pick<Project, 'name' | 'code' | 'tone'>> & { cover?: string | null }

export type Action =
  | { type: 'projects/replace'; projects: Project[] }
  | { type: 'map/align'; projectId: string; layout: MapLayout }
  | { type: 'note/add'; projectId: string; nodeId: string; text: string; author: string }
  | { type: 'profile/rename'; from: string; to: string }
  | { type: 'note/delete'; projectId: string; nodeId: string; noteId: string }
  | { type: 'project/add'; project: Project }
  | { type: 'project/delete'; projectId: string }
  | { type: 'project/status'; projectId: string; status: ProjectStatus }
  | { type: 'project/update'; projectId: string; patch: ProjectPatch }
  | { type: 'nodes/change'; projectId: string; changes: NodeChangeset<MapNode> }
  | { type: 'edges/change'; projectId: string; changes: EdgeChangeset<Edge> }
  | { type: 'edge/add'; projectId: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }
  | { type: 'edge/delete'; projectId: string; edgeId: string }
  | { type: 'edge/label'; projectId: string; edgeId: string; label: string }
  | { type: 'node/add'; projectId: string; kind: NodeKind; title: string; anchorId?: string | null; id?: string }
  | { type: 'node/update'; projectId: string; nodeId: string; patch: Partial<MapNodeData>; historyText?: string }
  | { type: 'node/delete'; projectId: string; nodeId: string }
  | { type: 'comment/add'; projectId: string; nodeId: string; text: string; id?: string; atEnd?: boolean }
  | { type: 'comment/edit'; projectId: string; nodeId: string; commentId: string; patch: Partial<Pick<NodeComment, 'text' | 'body'>> }
  | { type: 'comment/toggle'; projectId: string; nodeId: string; commentId: string }
  | { type: 'comment/delete'; projectId: string; nodeId: string; commentId: string }
  | { type: 'doc/add'; projectId: string; title: string; url: string }
  | { type: 'doc/delete'; projectId: string; docId: string }

function withProject(state: Project[], projectId: string, change: (project: Project) => Project): Project[] {
  let changed = false
  const next = state.map((project) => {
    if (project.id !== projectId) return project
    changed = true
    return change(project)
  })
  return changed ? next : state
}

function withNode(project: Project, nodeId: string, change: (node: MapNode) => MapNode): Project {
  return { ...project, nodes: project.nodes.map((node) => (node.id === nodeId ? change(node) : node)) }
}

/** Короткая выдержка для истории. */
function clip(text: string, max = 80): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/** Меняет задачи карточки и сразу пересчитывает её прогресс (и статус этапа) по выполненным задачам. */
function withTasks(node: MapNode, change: (comments: NodeComment[]) => NodeComment[]): MapNode {
  const before = node.data
  const synced = syncTaskProgress({ ...before, comments: change(before.comments) })
  const history =
    synced.status !== before.status
      ? [{ id: uid('h'), text: `Статус: ${STAGE_STATUS_LABELS[synced.status]} (по задачам)`, at: nowIso() }, ...before.history].slice(0, 60)
      : before.history
  return { ...node, data: { ...synced, history } }
}

/** Узлы «сбоку» от основной цепочки: висят над узлом и соединяются пунктиром. */
const SIDE_KINDS: NodeKind[] = ['checkpoint', 'comment']

function kindOf(project: Project, nodeId: string): NodeKind | undefined {
  return project.nodes.find((node) => node.id === nodeId)?.data.kind
}

/** Связь с учётом смысла символов: от «Решения» — «Да», потом «Нет»; к комментарию — пунктир без стрелки. */
function linkEdge(project: Project, source: string, target: string, sourceHandle?: string | null, targetHandle?: string | null): Edge {
  const sourceKind = kindOf(project, source)
  const targetKind = kindOf(project, target)
  const isComment = sourceKind === 'comment' || targetKind === 'comment'
  let label: string | undefined
  if (sourceKind === 'decision' && !isComment) {
    const used = project.edges.filter((edge) => edge.source === source).map((edge) => String(edge.label ?? ''))
    // Вниз из ромба обычно уходит ветка «Нет».
    const preferred = sourceHandle === 'b' ? ['Нет', 'Да'] : ['Да', 'Нет']
    label = preferred.find((option) => !used.includes(option))
  }
  return makeEdge(source, target, isComment || targetKind === 'checkpoint', label, { arrow: !isComment, sourceHandle, targetHandle })
}

/** Ось x, правее которой узлы сдвигаются, чтобы освободить место. */
function shiftRight(nodes: MapNode[], afterX: number, by: number): MapNode[] {
  return nodes.map((node) => (node.position.x > afterX ? { ...node, position: { ...node.position, x: node.position.x + by } } : node))
}

function addNode(project: Project, kind: NodeKind, title: string, anchorId?: string | null, newId?: string): Project {
  const id = newId ?? uid(kind)
  const main = project.nodes.filter((node) => !SIDE_KINDS.includes(node.data.kind) && node.data.kind !== 'end')
  const selected = anchorId ? project.nodes.find((node) => node.id === anchorId) : undefined
  // Опора — выделенный узел, а если ничего не выделено — последний узел цепочки.
  const anchor = selected ?? (main.length ? main.reduce((best, node) => (node.position.x > best.position.x ? node : best), main[0]) : undefined)
  const data = makeNodeData(title, kind, kind === 'checkpoint' ? { tone: 'orange' } : {})

  // Пустая карта: первый узел становится началом схемы, без связей.
  if (!anchor) {
    if (SIDE_KINDS.includes(kind)) return project
    return { ...project, nodes: [...project.nodes, makeNode(id, 0, Y_ROW, data)] }
  }

  // Веха и комментарий — над опорой, пунктиром.
  if (SIDE_KINDS.includes(kind)) {
    const taken = project.nodes.some(
      (node) => SIDE_KINDS.includes(node.data.kind) && Math.abs(node.position.x - anchor.position.x) < 60 && node.position.y < anchor.position.y,
    )
    const y = anchor.position.y - (taken ? 300 : 180)
    const node = makeNode(id, anchor.position.x, y, data)
    const withNode = { ...project, nodes: [...project.nodes, node] }
    const edge = kind === 'comment' ? linkEdge(withNode, id, anchor.id, 'b', 't') : linkEdge(withNode, anchor.id, id)
    return { ...withNode, edges: [...project.edges, edge] }
  }

  // От «Решения», у которого уже есть ветка вправо, новая ветка уходит вниз — «Нет».
  if (selected?.data.kind === 'decision') {
    const branches = project.edges.filter((edge) => edge.source === selected.id && !SIDE_KINDS.includes(kindOf(project, edge.target) ?? 'stage'))
    const hasRight = branches.some((edge) => edge.sourceHandle !== 'b')
    const hasDown = branches.some((edge) => edge.sourceHandle === 'b')
    // Вниз уходит только вторая ветка; если она уже есть — вставляем в правую ветку, как обычно.
    if (hasRight && !hasDown) {
      const below = project.nodes.filter((node) => Math.abs(node.position.x - selected.position.x) < 120 && node.position.y > selected.position.y)
      const y = (below.length ? Math.max(...below.map((node) => node.position.y)) : selected.position.y) + 260
      const node = makeNode(id, selected.position.x, y, data)
      const withNode = { ...project, nodes: [...project.nodes, node] }
      return { ...withNode, edges: [...project.edges, linkEdge(withNode, selected.id, id, 'b', 't')] }
    }
  }

  // Выделен узел цепочки — вставляем новый сразу после него, всё правее сдвигаем.
  if (selected && selected.data.kind !== 'end') {
    const next = project.edges.filter(
      (edge) => edge.source === selected.id && edge.sourceHandle !== 'b' && !SIDE_KINDS.includes(kindOf(project, edge.target) ?? 'stage'),
    )
    const node = makeNode(id, selected.position.x + X_STEP, selected.position.y, data)
    const nodes = [...shiftRight(project.nodes, selected.position.x + 10, X_STEP), node]
    const withNode = { ...project, nodes }
    const rewired = project.edges.map((edge) =>
      next.some((item) => item.id === edge.id)
        ? { ...edge, source: id, sourceHandle: undefined, label: kind === 'decision' ? 'Да' : undefined }
        : edge,
    )
    // Подпись ветки (например, «Да» от ромба) остаётся на входе в новый узел.
    const inbound = linkEdge({ ...withNode, edges: rewired.filter((edge) => !next.some((item) => item.id === edge.id)) }, selected.id, id)
    if (next.length === 1 && next[0].label) inbound.label = next[0].label
    return { ...withNode, edges: [...rewired, inbound] }
  }

  const x = anchor.position.x + X_STEP
  const node = makeNode(id, x, anchor.position.y || Y_ROW, data)
  const end = project.nodes.find((item) => item.data.kind === 'end')

  if (!end) {
    const withNode = { ...project, nodes: [...project.nodes, node] }
    return { ...withNode, edges: [...project.edges, linkEdge(withNode, anchor.id, id)] }
  }

  // Новый узел встаёт перед финишем, финиш сдвигается вправо.
  const withNode = {
    ...project,
    nodes: [
      ...project.nodes.map((item) => (item.id === end.id ? { ...item, position: { ...item.position, x: x + X_STEP } } : item)),
      node,
    ],
  }
  // Разрываем только связь «последний узел → финиш»; другие ветки, ведущие в финиш, не трогаем.
  const replaced = project.edges.find((edge) => edge.source === anchor.id && edge.target === end.id)
  const base = { ...withNode, edges: project.edges.filter((edge) => edge !== replaced) }
  const inbound = linkEdge(base, anchor.id, id)
  // Подпись ветки (например, «Да» от ромба) переходит на вход в новый узел.
  if (replaced?.label) inbound.label = replaced.label
  // linkEdge и для выхода к финишу: у «Решения» он сразу получит подпись «Да».
  return { ...base, edges: [...base.edges, inbound, linkEdge(base, id, end.id)] }
}

function removeNode(project: Project, nodeId: string): Project {
  const target = project.nodes.find((node) => node.id === nodeId)
  const incoming = project.edges.filter((edge) => edge.target === nodeId)
  const outgoing = project.edges.filter((edge) => edge.source === nodeId)
  const remaining = project.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId)

  // Если узел стоял в цепочке, соединяем соседей, чтобы схема не разрывалась.
  const canBridge =
    !SIDE_KINDS.includes(target?.data.kind ?? 'stage') &&
    incoming.length === 1 &&
    outgoing.length === 1 &&
    incoming[0].source !== outgoing[0].target
  const bridge = canBridge ? [makeEdge(incoming[0].source, outgoing[0].target)] : []

  return {
    ...project,
    nodes: project.nodes.filter((node) => node.id !== nodeId),
    edges: [...remaining, ...bridge],
  }
}

export function projectsReducer(state: Project[], action: Action): Project[] {
  switch (action.type) {
    case 'projects/replace':
      return action.projects

    case 'map/align':
      return withProject(state, action.projectId, (project) => alignProject({ ...project, layout: action.layout }))

    case 'profile/rename':
      // Сменили своё имя — обновляем его там, где оно стоит: ответственный и автор комментариев.
      return state.map((project) => ({
        ...project,
        nodes: project.nodes.map((node) =>
          node.data.assignee === action.from || node.data.notes.some((note) => note.author === action.from)
            ? {
                ...node,
                data: {
                  ...node.data,
                  assignee: node.data.assignee === action.from ? action.to : node.data.assignee,
                  notes: node.data.notes.map((note) => (note.author === action.from ? { ...note, author: action.to } : note)),
                },
              }
            : node,
        ),
      }))

    case 'note/add':
      return withProject(state, action.projectId, (project) =>
        withNode(project, action.nodeId, (node) => ({
          ...node,
          data: {
            ...node.data,
            notes: [...node.data.notes, { id: uid('n'), text: action.text, author: action.author, createdAt: nowIso() }],
            history: [{ id: uid('h'), text: `Комментарий: ${clip(action.text)}`, at: nowIso() }, ...node.data.history].slice(0, 60),
          },
        })),
      )

    case 'note/delete':
      return withProject(state, action.projectId, (project) =>
        withNode(project, action.nodeId, (node) => ({
          ...node,
          data: { ...node.data, notes: node.data.notes.filter((note) => note.id !== action.noteId) },
        })),
      )

    case 'project/add':
      return [...state, action.project]

    case 'project/delete':
      return state.filter((project) => project.id !== action.projectId)

    case 'project/status':
      return withProject(state, action.projectId, (project) => ({ ...project, status: action.status }))

    case 'project/update':
      return withProject(state, action.projectId, (project) => {
        const { cover, ...rest } = action.patch
        const next: Project = { ...project, ...rest }
        // cover: строка — новое фото, null — убрать фото, не указано — оставить как есть.
        if (cover === null) delete next.cover
        else if (cover !== undefined) next.cover = cover
        return next
      })

    case 'nodes/change':
      return withProject(state, action.projectId, (project) => ({
        ...project,
        nodes: applyNodeChanges(project.nodes, action.changes),
      }))

    case 'edges/change':
      return withProject(state, action.projectId, (project) => ({
        ...project,
        edges: applyEdgeChanges(project.edges, action.changes),
      }))

    case 'edge/add':
      return withProject(state, action.projectId, (project) => {
        const { source, target, sourceHandle, targetHandle } = action
        if (source === target) return project
        const exists = project.edges.some((edge) => edge.source === source && edge.target === target)
        return exists ? project : { ...project, edges: [...project.edges, linkEdge(project, source, target, sourceHandle, targetHandle)] }
      })

    case 'edge/delete':
      return withProject(state, action.projectId, (project) => ({
        ...project,
        edges: project.edges.filter((edge) => edge.id !== action.edgeId),
      }))

    case 'edge/label':
      return withProject(state, action.projectId, (project) => ({
        ...project,
        edges: project.edges.map((edge) => (edge.id === action.edgeId ? { ...edge, label: action.label || undefined } : edge)),
      }))

    case 'node/add':
      return withProject(state, action.projectId, (project) => {
        const next = addNode(project, action.kind, action.title.trim(), action.anchorId, action.id)
        // Расстановка при добавлении рассчитана на горизонтальную схему; вертикальную просто перестраиваем.
        return project.layout === 'vertical' ? alignProject(next) : next
      })

    case 'node/update':
      return withProject(state, action.projectId, (project) =>
        withNode(project, action.nodeId, (node) => ({
          ...node,
          data: {
            ...node.data,
            ...action.patch,
            history: action.historyText
              ? [{ id: uid('h'), text: action.historyText, at: nowIso() }, ...node.data.history].slice(0, 60)
              : node.data.history,
          },
        })),
      )

    case 'node/delete':
      return withProject(state, action.projectId, (project) => removeNode(project, action.nodeId))

    case 'comment/add':
      return withProject(state, action.projectId, (project) =>
        withNode(project, action.nodeId, (node) =>
          withTasks(node, (comments) => {
            const comment = { id: action.id ?? uid('c'), text: action.text, done: false, createdAt: nowIso() }
            return action.atEnd ? [...comments, comment] : [comment, ...comments]
          }),
        ),
      )

    case 'comment/edit':
      return withProject(state, action.projectId, (project) =>
        withNode(project, action.nodeId, (node) =>
          withTasks(node, (comments) => comments.map((comment) => (comment.id === action.commentId ? { ...comment, ...action.patch } : comment))),
        ),
      )

    case 'comment/toggle':
      return withProject(state, action.projectId, (project) =>
        withNode(project, action.nodeId, (node) =>
          withTasks(node, (comments) => comments.map((comment) => (comment.id === action.commentId ? { ...comment, done: !comment.done } : comment))),
        ),
      )

    case 'comment/delete':
      return withProject(state, action.projectId, (project) =>
        withNode(project, action.nodeId, (node) => withTasks(node, (comments) => comments.filter((comment) => comment.id !== action.commentId))),
      )

    case 'doc/add':
      return withProject(state, action.projectId, (project) => {
        const doc: ProjectDocument = { id: uid('doc'), title: action.title, url: action.url, addedAt: nowIso() }
        return { ...project, documents: [doc, ...project.documents] }
      })

    case 'doc/delete':
      return withProject(state, action.projectId, (project) => ({
        ...project,
        documents: project.documents.filter((doc) => doc.id !== action.docId),
      }))

    default:
      return state
  }
}
