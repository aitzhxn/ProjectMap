import { useState, useEffect } from 'react'
import { Download, Trash2, X } from 'lucide-react'
import {
  KIND_LABELS,
  KIND_OPTIONS,
  SHAPE_LABELS,
  SHAPE_OPTIONS,
  STAGE_STATUS_LABELS,
  STAGE_STATUS_OPTIONS,
  TONE_COLORS,
  TONE_LABELS,
  TONE_OPTIONS,
  isWorkKind,
} from '../lib/labels'
import { taskStats } from '../lib/taskProgress'
import { formatDateTime, formatDay } from '../lib/utils'
import { useProject, useProjects } from '../store/projectsStore'
import { SYMBOLS } from './symbols'
import { describeExport, exportNodeHistory } from '../lib/historyExport'
import { useToast } from '../ui/Toast'
import { Field, Segmented, SelectField, TextField } from '../ui/primitives'
import type { HistoryEntry, MapNode, MapNodeData, NodeKind, NodeShape, NodeTone, StageStatus } from '../types'

type PanelTab = 'details' | 'history'

type NodeDetailsProps = {
  projectId: string
  node: MapNode
  onClose: () => void
  onDelete: () => void
}

export function NodeDetails({ projectId, node, onClose, onDelete }: NodeDetailsProps) {
  const [tab, setTab] = useState<PanelTab>('details')
  const { dispatch } = useProjects()
  const data = node.data

  const update = (patch: Partial<MapNodeData>, historyText?: string) =>
    dispatch({ type: 'node/update', projectId, nodeId: node.id, patch, historyText })

  return (
    <aside className="details-panel" aria-label="Детали узла">
      <header className="panel-head">
        <div className="panel-title">
          <span className="eyebrow" title={SYMBOLS[data.kind].hint}>
            {KIND_LABELS[data.kind]}
            {SYMBOLS[data.kind].symbol !== KIND_LABELS[data.kind] && ` · ${SYMBOLS[data.kind].symbol}`}
          </span>
          <h2>{data.title}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Закрыть панель">
          <X size={18} />
        </button>
      </header>

      <Segmented<PanelTab>
        label="Разделы панели"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'details', label: 'Детали' },
          { value: 'history', label: 'История' },
        ]}
      />

      <div className="panel-body" key={tab}>
        {tab === 'details' && <DetailsForm node={node} update={update} onDelete={onDelete} />}
        {tab === 'history' && <History projectId={projectId} node={node} />}
      </div>
    </aside>
  )
}

type UpdateFn = (patch: Partial<MapNodeData>, historyText?: string) => void

function DetailsForm({ node, update, onDelete }: { node: MapNode; update: UpdateFn; onDelete: () => void }) {
  const data = node.data
  const isStage = isWorkKind(data.kind)
  const tasks = taskStats(data.comments)
  const byTasks = tasks.total > 0

  return (
    <div className="form-stack">
      <TextField label="Название" value={data.title} required onCommit={(value) => update({ title: value }, `Название: ${value}`)} />

      <div className="form-row">
        <SelectField<NodeKind>
          label="Тип узла"
          value={data.kind}
          options={KIND_OPTIONS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))}
          onChange={(kind) => update({ kind }, `Тип: ${KIND_LABELS[kind]}`)}
        />
        {isStage && (
          <SelectField<StageStatus>
            label="Статус"
            value={data.status}
            options={STAGE_STATUS_OPTIONS.map((status) => ({ value: status, label: STAGE_STATUS_LABELS[status] }))}
            onChange={(status) =>
              update(status === 'done' && !byTasks ? { status, progress: 100 } : { status }, `Статус: ${STAGE_STATUS_LABELS[status]}`)
            }
          />
        )}
      </div>

      <DateRange start={data.startDate} due={data.dueDate} onCommit={(startDate, dueDate) => update({ startDate, dueDate }, `Даты: ${formatDay(startDate)} – ${formatDay(dueDate)}`)} />

      <TextField label="Ответственный" value={data.assignee} placeholder="Имя ответственного" onCommit={(value) => update({ assignee: value }, `Ответственный: ${value || 'не назначен'}`)} />

      <div className="field">
        <span className="field-label">Цвет</span>
        <div className="swatches" role="radiogroup" aria-label="Цвет узла">
          {TONE_OPTIONS.map((tone: NodeTone) => (
            <button
              key={tone}
              type="button"
              role="radio"
              aria-checked={data.tone === tone}
              aria-label={TONE_LABELS[tone]}
              title={TONE_LABELS[tone]}
              className={`swatch ${data.tone === tone ? 'is-active' : ''}`}
              style={{ background: TONE_COLORS[tone] }}
              onClick={() => update({ tone })}
            />
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">Форма</span>
        <Segmented<NodeShape>
          label="Форма узла"
          value={data.shape}
          onChange={(shape) => update({ shape })}
          options={SHAPE_OPTIONS.map((shape) => ({ value: shape, label: SHAPE_LABELS[shape] }))}
        />
      </div>

      <div className="field">
        <span className="field-label">Прогресс · {data.progress}%</span>
        <input
          disabled={byTasks}
          type="range"
          min={0}
          max={100}
          step={5}
          value={data.progress}
          className="range"
          style={{ accentColor: TONE_COLORS[data.tone] }}
          onChange={(event) => update({ progress: Number(event.target.value) })}
          aria-label="Прогресс"
        />
        <small className="field-hint">
          {byTasks
            ? `Считается по задачам на карточке: выполнено ${tasks.done} из ${tasks.total}`
            : 'Добавьте задачи на карточке — прогресс будет считаться по ним'}
        </small>
      </div>

      <TextField label="Описание" value={data.description} multiline placeholder="Что входит в этап" onCommit={(value) => update({ description: value }, 'Изменено описание')} />
      <TextField label="Результат" value={data.result} multiline placeholder="Что должно получиться" onCommit={(value) => update({ result: value }, 'Изменён результат')} />

      <button type="button" className="btn btn-danger-ghost delete-node" onClick={onDelete}>
        <Trash2 size={15} /> Удалить узел
      </button>
    </div>
  )
}

function DateRange({ start, due, onCommit }: { start: string; due: string; onCommit: (start: string, due: string) => void }) {
  const [draftStart, setDraftStart] = useState(start)
  const [draftDue, setDraftDue] = useState(due)

  useEffect(() => {
    setDraftStart(start)
    setDraftDue(due)
  }, [start, due])

  const invalid = Boolean(draftStart && draftDue && draftStart > draftDue)

  const change = (nextStart: string, nextDue: string) => {
    setDraftStart(nextStart)
    setDraftDue(nextDue)
    if (nextStart && nextDue && nextStart > nextDue) return
    if (nextStart !== start || nextDue !== due) onCommit(nextStart, nextDue)
  }

  return (
    <div className="form-row">
      <Field label="Начало">
        <input type="date" className="input" value={draftStart} onChange={(event) => change(event.target.value, draftDue)} />
      </Field>
      <Field label="Дедлайн" error={invalid ? 'Раньше начала' : undefined}>
        <input type="date" className={`input ${invalid ? 'is-invalid' : ''}`} value={draftDue} onChange={(event) => change(draftStart, event.target.value)} />
      </Field>
    </div>
  )
}

function History({ projectId, node }: { projectId: string; node: MapNode }) {
  const project = useProject(projectId)
  const { showToast } = useToast()
  const entries: HistoryEntry[] = node.data.history
  const exportCsv = () => {
    if (!project) return
    const message = describeExport(exportNodeHistory(project, node))
    showToast(message ?? 'У карточки пока нечего выгружать', message ? 'success' : 'info')
  }

  return (
    <div className="history-wrap">
    <div className="history-head">
      <span className="muted small">Записей: {entries.length}</span>
      <button type="button" className="btn btn-ghost btn-compact" onClick={exportCsv} title="Скачать архив: история, задачи и комментарии этой карточки (таблицы для Excel)">
        <Download size={14} /> Выгрузить
      </button>
    </div>
    {entries.length === 0 && <p className="muted small empty-line">Изменений пока нет. Они появятся здесь автоматически.</p>}
    <ol className="history-list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <span className="history-dot" />
          <div>
            <p>{entry.text}</p>
            <small>{formatDateTime(entry.at)}</small>
          </div>
        </li>
      ))}
    </ol>
    </div>
  )
}
