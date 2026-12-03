import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  getViewportForBounds,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type EdgeMouseHandler,
  type NodeChangeset,
  type NodeMouseHandler,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { toPng } from 'html-to-image'
import { AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter, ChevronDown, Download, Hand, History, Shapes, Maximize2, MousePointer2, Plus, Printer, Search, Trash2, ZoomIn, ZoomOut } from 'lucide-react'
import { ConfirmDialog, PromptModal } from '../ui/Modal'
import { EmptyState } from '../ui/primitives'
import { useToast } from '../ui/Toast'
import { useProjects } from '../store/projectsStore'
import { projectProgress } from '../lib/utils'
import { describeExport, exportProjectHistory } from '../lib/historyExport'
import { KIND_LABELS } from '../lib/labels'
import { EDGE_COLOR } from '../store/factories'
import { FlowEdge } from './FlowEdge'
import { MapLayoutContext, MapNodeView, MapProjectContext } from './MapNodeView'
import { NodeDetails } from './NodeDetails'
import type { MapLayout, MapNode, NodeKind, Project } from '../types'
import { ADDABLE_KINDS, SYMBOLS, SymbolIcon } from './symbols'

const NODE_TYPES = { mapNode: MapNodeView }
/** Подменяем встроенную ступенчатую связь своей: подпись «Да»/«Нет» — плашкой у начала ветки. */
const EDGE_TYPES = { smoothstep: FlowEdge }
/** Y узла — его центр: узлы одного ряда стоят на одной линии, стрелки между ними прямые. */
const NODE_ORIGIN: [number, number] = [0, 0.5]
const DEFAULT_EDGE_OPTIONS = {
  type: 'smoothstep',
  style: { stroke: EDGE_COLOR, strokeWidth: 1.8 },
  markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_COLOR, width: 16, height: 16 },
}

type ConfirmTarget = { kind: 'node' | 'edge'; id: string; title: string }
type Mode = 'select' | 'pan'

const ADD_TEXT: Partial<Record<NodeKind, { title: string; label: string; placeholder: string }>> = {
  terminator: { title: 'Новый терминатор', label: 'Текст', placeholder: 'Например, Отмена или Передача заказчику' },
  stage: { title: 'Новый этап', label: 'Название этапа', placeholder: 'Например, Тестирование' },
  subprocess: { title: 'Новый подпроцесс', label: 'Название подпроцесса', placeholder: 'Например, Модуль оплаты' },
  decision: { title: 'Новое решение', label: 'Условие', placeholder: 'Например, Тесты пройдены?' },
  data: { title: 'Новые данные', label: 'Название данных', placeholder: 'Например, Счёт на оплату' },
  preparation: { title: 'Новая подготовка', label: 'Что готовим или повторяем', placeholder: 'Например, Спринт × 4' },
  connector: { title: 'Новый соединитель', label: 'Метка', placeholder: 'Например, A' },
  comment: { title: 'Новый комментарий', label: 'Текст комментария', placeholder: 'Например, Согласовать с юристами' },
  checkpoint: { title: 'Новая веха', label: 'Название вехи', placeholder: 'Например, Дедлайн MVP' },
}

const EDGE_LABEL_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Без подписи' },
  { value: 'Да', label: 'Да' },
  { value: 'Нет', label: 'Нет' },
]

export function MapTab({ project }: { project: Project }) {
  return (
    <ReactFlowProvider>
      <MapCanvas project={project} />
    </ReactFlowProvider>
  )
}

function MapCanvas({ project }: { project: Project }) {
  const { dispatch } = useProjects()
  const { zoomIn, zoomOut, fitView, setCenter, getNode, getNodesBounds } = useReactFlow<MapNode, Edge>()
  const { showToast } = useToast()
  const canvasRef = useRef<HTMLDivElement>(null)

  const [mode, setMode] = useState<Mode>('select')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [addKind, setAddKind] = useState<NodeKind | null>(null)
  const [symbolsOpen, setSymbolsOpen] = useState(false)
  const symbolsRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmTarget | null>(null)

  // Меню символов закрывается по клику мимо и по Esc.
  useEffect(() => {
    if (!symbolsOpen) return
    const onDown = (event: PointerEvent) => {
      if (!symbolsRef.current?.contains(event.target as Node)) setSymbolsOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSymbolsOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [symbolsOpen])

  // Прогресс проекта считается по этапам и показывается прямо на узле проекта.
  const nodes = useMemo(() => {
    const progress = projectProgress(project)
    return project.nodes.map((node) =>
      node.data.kind === 'project' && node.data.progress !== progress
        ? { ...node, data: { ...node.data, progress } }
        : node,
    )
  }, [project])

  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null
  const matches = query.trim()
    ? nodes.filter((node) => node.data.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6)
    : []

  const onNodesChange = useCallback(
    (changes: NodeChangeset<MapNode>) => dispatch({ type: 'nodes/change', projectId: project.id, changes }),
    [dispatch, project.id],
  )
  const onEdgesChange = useCallback(
    (changes: EdgeChangeset<Edge>) => dispatch({ type: 'edges/change', projectId: project.id, changes }),
    [dispatch, project.id],
  )
  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return
      dispatch({
        type: 'edge/add',
        projectId: project.id,
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle,
        targetHandle: connection.targetHandle,
      })
    },
    [dispatch, project.id],
  )

  const onNodeClick: NodeMouseHandler<MapNode> = useCallback((_, node) => {
    setSelectedNodeId(node.id)
    setSelectedEdgeId(null)
  }, [])
  const onEdgeClick: EdgeMouseHandler<Edge> = useCallback((_, edge) => {
    setSelectedEdgeId(edge.id)
    setSelectedNodeId(null)
  }, [])
  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
  }, [])

  const layout = project.layout ?? 'horizontal'
  const alignMap = (next: MapLayout) => {
    dispatch({ type: 'map/align', projectId: project.id, layout: next })
    window.setTimeout(() => fitView({ padding: 0.25, duration: 400 }), 60)
  }

  const focusNode = (node: MapNode) => {
    const measured = getNode(node.id)?.measured
    setSelectedNodeId(node.id)
    setSelectedEdgeId(null)
    setCenter(node.position.x + (measured?.width ?? 220) / 2, node.position.y, {
      zoom: 1,
      duration: 450,
    })
    setQuery('')
  }

  const deleteConfirmed = () => {
    if (!confirm) return
    if (confirm.kind === 'node') {
      dispatch({ type: 'node/delete', projectId: project.id, nodeId: confirm.id })
      setSelectedNodeId(null)
    } else {
      dispatch({ type: 'edge/delete', projectId: project.id, edgeId: confirm.id })
      setSelectedEdgeId(null)
    }
    setConfirm(null)
  }

  const addNodeFromPrompt = (title: string) => {
    if (!addKind) return
    // Новый узел встаёт после выделенного; без выделения — в конец цепочки.
    dispatch({ type: 'node/add', projectId: project.id, kind: addKind, title, anchorId: selectedNodeId })
  }

  const exportPng = async () => {
    const viewport = canvasRef.current?.querySelector<HTMLElement>('.react-flow__viewport')
    if (!viewport || nodes.length === 0) return
    // Снимок строится по всей схеме, а не по видимой части экрана.
    const bounds = getNodesBounds(nodes.map((node) => node.id))
    const padding = 60
    const width = Math.max(800, Math.ceil(bounds.width + padding * 2))
    const height = Math.max(500, Math.ceil(bounds.height + padding * 2))
    const { x, y, zoom } = getViewportForBounds(bounds, width, height, 0.5, 2, 0)
    setExporting(true)
    try {
      const dataUrl = await toPng(viewport, {
        // Фон картинки — как у карты в текущей теме.
        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || '#ffffff',
        width,
        height,
        pixelRatio: 2,
        style: { width: `${width}px`, height: `${height}px`, transform: `translate(${x}px, ${y}px) scale(${zoom})` },
      })
      const link = document.createElement('a')
      link.download = `${project.name} — схема.png`
      link.href = dataUrl
      link.click()
      showToast('Схема сохранена в PNG', 'success')
    } catch (error) {
      console.error('Не удалось экспортировать схему.', error)
      showToast('Не удалось экспортировать схему в PNG', 'error')
    } finally {
      setExporting(false)
    }
  }

  const exportHistory = () => {
    const message = describeExport(exportProjectHistory(project))
    showToast(message ?? 'У карточек пока нет истории, задач и комментариев', message ? 'success' : 'info')
  }

  // Печать: вписываем всю схему и открываем диалог печати. В PDF — через «Сохранить как PDF».
  const printMap = () => {
    fitView({ padding: 0.15, duration: 0 })
    window.setTimeout(() => window.print(), 300)
  }

  const currentEdge = project.edges.find((edge) => edge.id === selectedEdgeId)
  const currentLabel = currentEdge?.label ? String(currentEdge.label) : ''

  const isEmpty = project.nodes.length === 0

  return (
    <div className="map-wrap">
    <div className="map-layout">
      <div className="map-canvas" ref={canvasRef}>
        <div className="map-toolbar" role="toolbar" aria-label="Инструменты карты">
          <div className="segmented" role="group" aria-label="Режим работы с картой">
            <button type="button" className={mode === 'select' ? 'is-active' : ''} aria-pressed={mode === 'select'} onClick={() => setMode('select')} title="Режим выбора: рамка и выделение узлов">
              <MousePointer2 size={15} /> Выбор
            </button>
            <button type="button" className={mode === 'pan' ? 'is-active' : ''} aria-pressed={mode === 'pan'} onClick={() => setMode('pan')} title="Режим перемещения по карте">
              <Hand size={15} /> Рука
            </button>
          </div>
          <div className="toolbar-group">
            <button type="button" className="btn btn-ghost" onClick={() => setAddKind('stage')} title={`${SYMBOLS.stage.symbol}: ${SYMBOLS.stage.hint}`}>
              <Plus size={15} /> Этап
            </button>
            <div className="symbol-menu-wrap" ref={symbolsRef}>
              <button
                type="button"
                className={`btn btn-ghost ${symbolsOpen ? 'is-active' : ''}`}
                onClick={() => setSymbolsOpen((value) => !value)}
                aria-expanded={symbolsOpen}
                aria-haspopup="menu"
                title="Символы блок-схемы: решение, данные, подпроцесс и другие"
              >
                <Shapes size={15} /> Символы <ChevronDown size={14} />
              </button>
              {symbolsOpen && (
                <ul className="symbol-menu" role="menu">
                  <li className="symbol-menu-head">
                    {selectedNode ? (
                      <>Добавится после «<b>{selectedNode.data.title}</b>»</>
                    ) : (
                      'Добавится в конец карты. Выделите узел, чтобы вставить после него.'
                    )}
                  </li>
                  {ADDABLE_KINDS.map((kind) => (
                    <li key={kind}>
                      <button
                        type="button"
                        role="menuitem"
                        className="symbol-item"
                        onClick={() => {
                          setSymbolsOpen(false)
                          setAddKind(kind)
                        }}
                      >
                        <SymbolIcon kind={kind} />
                        <span className="symbol-text">
                          <strong>
                            {KIND_LABELS[kind]}
                            {SYMBOLS[kind].symbol !== KIND_LABELS[kind] && <small>{SYMBOLS[kind].symbol}</small>}
                          </strong>
                          <span>{SYMBOLS[kind].hint}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="segmented align-switch" role="group" aria-label="Выровнять схему">
              <button
                type="button"
                className={layout === 'horizontal' ? 'is-active' : ''}
                aria-pressed={layout === 'horizontal'}
                onClick={() => alignMap('horizontal')}
                title="Выровнять по горизонтали: поток слева направо, ветки решений — вниз"
              >
                <AlignHorizontalDistributeCenter size={15} /> По горизонтали
              </button>
              <button
                type="button"
                className={layout === 'vertical' ? 'is-active' : ''}
                aria-pressed={layout === 'vertical'}
                onClick={() => alignMap('vertical')}
                title="Выровнять по вертикали: поток сверху вниз, ветки решений — вправо"
              >
                <AlignVerticalDistributeCenter size={15} /> По вертикали
              </button>
            </div>
          </div>
          {selectedEdgeId && (
            <div className="toolbar-group edge-tools">
              <div className="segmented" role="group" aria-label="Подпись связи">
                {EDGE_LABEL_OPTIONS.map((option) => (
                  <button
                    key={option.value || 'none'}
                    type="button"
                    className={currentLabel === option.value ? 'is-active' : ''}
                    aria-pressed={currentLabel === option.value}
                    onClick={() => dispatch({ type: 'edge/label', projectId: project.id, edgeId: selectedEdgeId, label: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-danger-ghost" onClick={() => setConfirm({ kind: 'edge', id: selectedEdgeId, title: 'связь' })}>
                <Trash2 size={15} /> Связь
              </button>
            </div>
          )}
        </div>

        <div className="map-search">
          <label className="search-input">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && matches[0]) focusNode(matches[0])
                if (event.key === 'Escape') setQuery('')
              }}
              placeholder="Найти узел"
              aria-label="Поиск узла на карте"
            />
          </label>
          {matches.length > 0 && (
            <ul className="search-results">
              {matches.map((node) => (
                <li key={node.id}>
                  <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => focusNode(node)}>
                    <span>{node.data.title}</span>
                    <small>{KIND_LABELS[node.data.kind]}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="map-zoom" role="group" aria-label="Масштаб">
          <button type="button" className="icon-btn" onClick={() => zoomOut({ duration: 200 })} aria-label="Уменьшить">
            <ZoomOut size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={() => fitView({ padding: 0.25, duration: 350 })} aria-label="Показать всю карту">
            <Maximize2 size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={() => zoomIn({ duration: 200 })} aria-label="Увеличить">
            <ZoomIn size={16} />
          </button>
          <span className="map-zoom-sep" aria-hidden="true" />
          <button type="button" className="btn btn-ghost btn-compact" onClick={exportPng} disabled={exporting} title="Сохранить схему картинкой PNG">
            <Download size={15} /> {exporting ? 'Сохраняю…' : 'PNG'}
          </button>
          <button type="button" className="btn btn-ghost btn-compact" onClick={printMap} title="Печать или сохранение в PDF">
            <Printer size={15} /> PDF
          </button>
          <button type="button" className="btn btn-ghost btn-compact" onClick={exportHistory} title="Скачать архив: история, задачи и комментарии всех карточек (таблицы для Excel)">
            <History size={15} /> История
          </button>
        </div>

        <MapProjectContext.Provider value={project.id}>
        <MapLayoutContext.Provider value={layout}>
        <ReactFlow<MapNode, Edge>
          nodes={nodes}
          edges={project.edges}
          nodeTypes={NODE_TYPES}
          nodeOrigin={NODE_ORIGIN}
          edgeTypes={EDGE_TYPES}
          defaultEdgeOptions={DEFAULT_EDGE_OPTIONS}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onEdgeClick={onEdgeClick}
          onPaneClick={onPaneClick}
          selectionOnDrag={mode === 'select'}
          panOnDrag={mode === 'pan' ? true : [1, 2]}
          panOnScroll
          zoomOnDoubleClick={false}
          deleteKeyCode={null}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          minZoom={0.3}
          maxZoom={1.8}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="var(--map-dot)" />
        </ReactFlow>
        </MapLayoutContext.Provider>
        </MapProjectContext.Provider>

        {isEmpty && (
          <div className="map-empty">
            <EmptyState icon={<Plus size={22} />} title="На карте пока пусто" text="Добавьте этап кнопкой «Этап» в верхней панели." />
          </div>
        )}
      </div>

      {selectedNode && (
        <NodeDetails
          key={selectedNode.id}
          projectId={project.id}
          node={selectedNode}
          onClose={() => setSelectedNodeId(null)}
          onDelete={() => setConfirm({ kind: 'node', id: selectedNode.id, title: selectedNode.data.title })}
        />
      )}

      {addKind && (
        <PromptModal
          title={ADD_TEXT[addKind]?.title ?? 'Новый узел'}
          label={ADD_TEXT[addKind]?.label ?? 'Название'}
          placeholder={ADD_TEXT[addKind]?.placeholder}
          onClose={() => setAddKind(null)}
          onSubmit={addNodeFromPrompt}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.kind === 'node' ? 'Удалить узел?' : 'Удалить связь?'}
          message={
            confirm.kind === 'node'
              ? `Узел «${confirm.title}» и его задачи будут удалены. Соседние узлы соединятся между собой.`
              : 'Связь между узлами будет удалена.'
          }
          onCancel={() => setConfirm(null)}
          onConfirm={deleteConfirmed}
        />
      )}
    </div>
    </div>
  )
}
