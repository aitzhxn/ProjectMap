import type { Edge } from '@xyflow/react'
import { MarkerType } from '@xyflow/react'
import { getProfile } from './profile'
import { makeCode, nowIso, uid } from '../lib/utils'
import type { MapNode, MapNodeData, NodeKind, NodeTone, Project, ProjectDocument, ProjectStatus } from '../types'

export const X_STEP = 280
export const Y_ROW = 220
export const Y_CHECKPOINT = 40

export const EDGE_COLOR = '#b4aed0'

export function makeNodeData(title: string, kind: NodeKind, partial: Partial<MapNodeData> = {}): MapNodeData {
  const isRound = kind === 'start' || kind === 'end' || kind === 'terminator' || kind === 'connector'
  return {
    title,
    kind,
    shape: isRound ? 'circle' : 'rounded',
    tone: kind === 'start' || kind === 'end' || kind === 'terminator' || kind === 'comment' || kind === 'connector' ? 'gray' : 'violet',
    status: 'planned',
    progress: 0,
    startDate: '',
    dueDate: '',
    assignee: getProfile().name,
    description: '',
    result: '',
    comments: [],
    notes: [],
    history: [],
    ...partial,
  }
}

export function makeNode(id: string, x: number, y: number, data: MapNodeData): MapNode {
  return { id, type: 'mapNode', position: { x, y }, data }
}

type EdgeOptions = { arrow?: boolean; sourceHandle?: string | null; targetHandle?: string | null }

export function makeEdge(source: string, target: string, dashed = false, label?: string, options: EdgeOptions = {}): Edge {
  const { arrow = true, sourceHandle, targetHandle } = options
  return {
    id: uid('e'),
    source,
    target,
    sourceHandle: sourceHandle ?? undefined,
    targetHandle: targetHandle ?? undefined,
    label,
    labelBgPadding: [6, 3],
    labelBgBorderRadius: 6,
    labelBgStyle: { fill: '#ffffff', stroke: '#d9d4ea' },
    labelStyle: { fontSize: 12, fontWeight: 650, fill: '#4b5263' },
    type: 'smoothstep',
    style: { stroke: EDGE_COLOR, strokeWidth: 1.8, strokeDasharray: dashed ? '5 5' : undefined },
    markerEnd: arrow ? { type: MarkerType.ArrowClosed, color: EDGE_COLOR, width: 16, height: 16 } : undefined,
  }
}

type ProjectDraftInput = {
  id?: string
  name: string
  tone?: NodeTone
  status?: ProjectStatus
  statusTitle?: string
  stages?: (Partial<MapNodeData> & { title: string })[]
  checkpoint?: { title: string; dueDate: string }
  documents?: ProjectDocument[]
}

/** Строит проект как цепочку: старт → проект → статус → этапы → финиш, плюс опциональная контрольная точка. */
export function createProject(input: ProjectDraftInput): Project {
  const id = input.id ?? uid('project')
  const tone = input.tone ?? 'violet'
  const stages = input.stages ?? []
  const nodes: MapNode[] = []

  const chain: string[] = []
  const push = (node: MapNode) => {
    nodes.push(node)
    chain.push(node.id)
  }

  push(makeNode(`${id}-start`, 0, Y_ROW, makeNodeData('Старт', 'start')))
  push(makeNode(`${id}-project`, X_STEP, Y_ROW, makeNodeData(input.name, 'project', { tone, progress: 0 })))
  push(makeNode(`${id}-status`, X_STEP * 2, Y_ROW, makeNodeData(input.statusTitle ?? 'Новый', 'status', { tone: 'orange', shape: 'square' })))

  stages.forEach((stage, index) => {
    push(makeNode(`${id}-s${index}`, X_STEP * (3 + index), Y_ROW, makeNodeData(stage.title, 'stage', {
      assignee: getProfile().name,
      ...stage,
      comments: stage.comments ?? [],
      history: stage.history ?? [],
    })))
  })

  push(makeNode(`${id}-end`, X_STEP * (3 + stages.length), Y_ROW, makeNodeData('Финиш', 'end')))

  const edges: Edge[] = chain.slice(1).map((target, index) => makeEdge(chain[index], target))

  if (input.checkpoint && stages.length > 0) {
    const anchorIndex = Math.min(1, stages.length - 1)
    const anchorId = `${id}-s${anchorIndex}`
    const anchor = nodes.find((node) => node.id === anchorId)
    if (anchor) {
      nodes.push(makeNode(`${id}-cp`, anchor.position.x, Y_CHECKPOINT, makeNodeData(input.checkpoint.title, 'checkpoint', {
        dueDate: input.checkpoint.dueDate,
        tone: 'orange',
      })))
      edges.push(makeEdge(anchorId, `${id}-cp`, true))
    }
  }

  return {
    id,
    name: input.name,
    code: makeCode(input.name),
    tone,
    status: input.status ?? 'active',
    createdAt: nowIso(),
    nodes,
    edges,
    documents: input.documents ?? [],
  }
}

/** Новый проект без шаблонных узлов: карта пустая, узлы пользователь добавляет сам. */
export function createBlankProject(name: string): Project {
  const id = uid('project')
  return {
    id,
    name,
    code: makeCode(name),
    tone: 'violet',
    status: 'active',
    createdAt: nowIso(),
    nodes: [],
    edges: [],
    documents: [],
  }
}
