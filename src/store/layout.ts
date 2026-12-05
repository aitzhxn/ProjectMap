import type { Edge } from '@xyflow/react'
import type { MapNode, NodeKind, Project } from '../types'

/**
 * Раскладка блок-схемы. Позиция узла по Y — это его центр (nodeOrigin [0, 0.5] на карте),
 * поэтому узлы одного ряда стоят на одной линии и стрелки между ними идут прямо.
 */
const GAP_X = 90
const GAP_Y = 80
const SIDE_GAP = 46
const SIDE_KINDS: NodeKind[] = ['checkpoint', 'comment']

// Размеры по умолчанию — пока узел ещё не измерен на экране.
const DEFAULT_SIZE: Partial<Record<NodeKind, [number, number]>> = {
  start: [90, 34], end: [90, 34], terminator: [110, 34], connector: [104, 104],
  decision: [210, 130], data: [220, 76], preparation: [220, 76],
  stage: [230, 150], subprocess: [230, 150], project: [240, 110], status: [210, 80],
  checkpoint: [210, 50], comment: [210, 50],
}

export function nodeSize(node: MapNode): { w: number; h: number } {
  const [w, h] = DEFAULT_SIZE[node.data.kind] ?? [230, 120]
  return { w: node.measured?.width ?? w, h: node.measured?.height ?? h }
}

type Rect = { x: number; y: number; w: number; h: number }
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w + 24 && b.x < a.x + a.w + 24 && a.y - a.h / 2 < b.y + b.h / 2 + 24 && b.y - b.h / 2 < a.y + a.h / 2 + 24

const isSide = (node: MapNode | undefined) => !node || SIDE_KINDS.includes(node.data.kind)

/**
 * Выстраивает цепочку от «Старта» по направлению project.layout:
 * горизонтально — поток вправо, ветки решений вниз; вертикально — поток вниз, ветки вправо.
 */
export function alignProject(project: Project): Project {
  const byId = new Map(project.nodes.map((node) => [node.id, node]))
  const flowEdges = project.edges.filter((edge) => !isSide(byId.get(edge.source)) && !isSide(byId.get(edge.target)))
  const hasIncoming = new Set(flowEdges.map((edge) => edge.target))
  const roots = project.nodes.filter((node) => !isSide(node) && (node.data.kind === 'start' || !hasIncoming.has(node.id)))
  roots.sort((a, b) => Number(b.data.kind === 'start') - Number(a.data.kind === 'start') || a.position.x - b.position.x)

  const placed = new Map<string, Rect>()
  const place = (node: MapNode, x: number, y: number) => placed.set(node.id, { x, y, ...nodeSize(node) })
  const free = (rect: Rect) => ![...placed.values()].some((other) => overlaps(rect, other))

  const vertical = project.layout === 'vertical'

  const visit = (node: MapNode) => {
    const me = placed.get(node.id)!
    const out = flowEdges
      .filter((edge: Edge) => edge.source === node.id)
      .sort((a, b) => Number(a.sourceHandle === 'b') - Number(b.sourceHandle === 'b'))
    for (const edge of out) {
      const target = byId.get(edge.target)
      if (!target || placed.has(target.id)) continue
      const size = nodeSize(target)
      const branch = edge.sourceHandle === 'b'
      // По горизонтали поток идёт вправо, ветка «Нет» — вверх; по вертикали поток вниз, ветка — вправо.
      const down = vertical && !branch
      const up = !vertical && branch
      const rect: Rect = down
        ? { x: me.x + (me.w - size.w) / 2, y: me.y + me.h / 2 + GAP_Y + size.h / 2, ...size }
        : up
          ? { x: me.x + (me.w - size.w) / 2, y: me.y - me.h / 2 - GAP_Y - size.h / 2, ...size }
          : { x: me.x + me.w + GAP_X, y: me.y, ...size }
      // Ветка не должна наезжать на уже расставленные узлы: отодвигаем её дальше от потока.
      if (branch) {
        while (!free(rect)) {
          if (up) rect.y -= 40
          else rect.x += 40
        }
      }
      placed.set(target.id, rect)
      visit(target)
    }
  }

  // Каждая отдельная цепочка выстраивается от своего начала; обычно она одна — от «Старта».
  for (const root of roots) {
    if (placed.has(root.id)) continue
    place(root, root.position.x, root.position.y)
    visit(root)
  }

  // Заметки и вехи — сбоку от своего узла (над ним по горизонтали, слева по вертикали), стопкой.
  const stacked = new Map<string, number>()
  for (const side of project.nodes.filter(isSide)) {
    const link = project.edges.find((edge) => edge.source === side.id || edge.target === side.id)
    const key = link ? (link.source === side.id ? link.target : link.source) : ''
    const anchor = placed.get(key)
    if (!anchor) continue
    const size = nodeSize(side)
    if (vertical) {
      const right = stacked.get(key) ?? anchor.x
      const x = right - SIDE_GAP - size.w
      stacked.set(key, x)
      placed.set(side.id, { x, y: anchor.y, ...size })
    } else {
      const top = stacked.get(key) ?? anchor.y - anchor.h / 2
      const y = top - SIDE_GAP - size.h / 2
      stacked.set(key, y - size.h / 2)
      placed.set(side.id, { x: anchor.x + (anchor.w - size.w) / 2, y, ...size })
    }
  }

  return {
    ...project,
    nodes: project.nodes.map((node) => {
      const rect = placed.get(node.id)
      return rect ? { ...node, position: { x: Math.round(rect.x), y: Math.round(rect.y) } } : node
    }),
  }
}
