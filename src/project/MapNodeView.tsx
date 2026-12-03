import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from '@xyflow/react'
import { ChevronDown, Maximize2, MessageSquare, Minus, Plus, Send, X } from 'lucide-react'
import { KIND_LABELS, TONE_COLORS } from '../lib/labels'
import { formatDateTime, formatDay, initials, uid } from '../lib/utils'
import { useProfile } from '../store/profile'
import { useProjects } from '../store/projectsStore'
import { Avatar, ProgressBar, StatusBadge } from '../ui/primitives'
import { Modal } from '../ui/Modal'
import type { MapLayout, MapNode, NodeComment, NodeNote } from '../types'

const MAX_PREVIEW = 3
/** Карточки-прямоугольники держат задачи внутри себя; у фигур (старт, финиш, ромб, данные) — блок под фигурой. */
const BOXY = new Set(['stage', 'subprocess', 'project', 'status', 'checkpoint'])
/** Контуры фигур ГОСТ в координатах 0–100 (растягиваются по размеру узла). */
const FIGURES: Partial<Record<string, string>> = {
  decision: '50,1 99,50 50,99 1,50',
  data: '12,1 99,1 88,99 1,99',
  preparation: '14,1 86,1 99,50 86,99 14,99 1,50',
}

/** Служебным символам задачи не нужны. */
const NO_TODOS = new Set(['comment', 'connector'])

/** Id проекта, которому принадлежит карта: нужен узлу, чтобы писать комментарии. */
export const MapProjectContext = createContext('')
/** Направление схемы: от него зависит, с каких сторон у узлов вход и выход. */
export const MapLayoutContext = createContext<MapLayout>('horizontal')

export function MapNodeView({ id, data, selected }: NodeProps<MapNode>) {
  const style = { '--tone': TONE_COLORS[data.tone] } as CSSProperties
  const classes = ['map-node', `kind-${data.kind}`, `shape-${data.shape}`, FIGURES[data.kind] ? 'is-figure' : '', selected ? 'is-selected' : ''].join(' ')
  const inside = BOXY.has(data.kind)
  const vertical = useContext(MapLayoutContext) === 'vertical'
  // Точки подключения сменили сторону — просим xyflow перемерить их, иначе стрелки идут к старым местам.
  const updateInternals = useUpdateNodeInternals()
  useEffect(() => updateInternals(id), [vertical, id, updateInternals])
  const todos = <NodeTodos nodeId={id} comments={data.comments} notes={data.notes} inside={inside} />

  return (
    <div className={`node-wrap ${vertical ? 'is-vertical' : ''}`} style={style}>
      <div className={classes}>
        {/* Порядок важен: связи без явной точки берут первую — слева вход, справа выход. */}
        {/* Вертикальная схема поворачивает точки: вход сверху, выход снизу, ветка «Нет» — вправо. */}
        <Handle type="target" position={vertical ? Position.Top : Position.Left} className="node-port" />
        <Handle type="source" position={vertical ? Position.Bottom : Position.Right} className="node-port" />
        <Handle type="target" id="t" position={vertical ? Position.Left : Position.Top} className="node-port is-extra" />
        {(data.kind === 'decision' || data.kind === 'comment') && (
          <Handle type="source" id="b" position={vertical ? Position.Right : Position.Bottom} className="node-port is-extra" />
        )}
        {data.kind === 'start' || data.kind === 'end' || data.kind === 'terminator' ? (
          <div className="node-pill">{data.title}</div>
        ) : FIGURES[data.kind] ? (
          <>
            {/* Фигура рисуется SVG: так у ромба и параллелограмма есть рамка, тень и подсветка, как у карточек. */}
            <svg className="node-figure" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polygon points={FIGURES[data.kind]} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="node-figure-text">
              <span className="node-kicker">{KIND_LABELS[data.kind]}</span>
              <strong>{data.title}</strong>
            </div>
          </>
        ) : data.kind === 'connector' ? (
          <div className="node-connector" title="Соединитель: продолжение в узле с той же меткой">
            <strong>{data.title}</strong>
          </div>
        ) : data.kind === 'comment' ? (
          <div className="node-comment">
            <p>{data.title}</p>
          </div>
        ) : data.kind === 'checkpoint' ? (
          <div className="node-checkpoint">
            <span className="node-kicker">Веха</span>
            <strong>{data.title}</strong>
            {data.dueDate && <small>до {formatDay(data.dueDate)}</small>}
            {todos}
          </div>
        ) : data.kind === 'status' ? (
          <div className="node-status">
            <span className="node-kicker">Статус</span>
            <strong>{data.title}</strong>
            {todos}
          </div>
        ) : data.kind === 'project' ? (
          <div className="node-project">
            <span className="node-kicker">Проект</span>
            <strong>{data.title}</strong>
            <div className="node-progress-row">
              <ProgressBar value={data.progress} tone={data.tone} label="Прогресс проекта" />
              <span>{data.progress}%</span>
            </div>
            {todos}
          </div>
        ) : (
          <div className="node-stage">
            <div className="node-stage-head">
              <span className="node-kicker">{data.kind === 'subprocess' ? 'Подпроцесс' : 'Этап'}</span>
              <StatusBadge status={data.status} />
            </div>
            <strong>{data.title}</strong>
            <small className="node-dates">
              {data.startDate || data.dueDate ? `${formatDay(data.startDate)} → ${formatDay(data.dueDate)}` : 'Даты не заданы'}
            </small>
            {data.description && <p className="node-desc">{data.description}</p>}
            {data.result && (
              <p className="node-result">
                <b>Результат:</b> {data.result}
              </p>
            )}
            <div className="node-progress-row">
              <ProgressBar value={data.progress} tone={data.tone} label="Прогресс этапа" />
              <span>{data.progress}%</span>
            </div>
            <div className="node-foot">
              {data.assignee ? <Avatar name={data.assignee} small /> : <span />}
            </div>
            {todos}
          </div>
        )}
      </div>

      {!inside && !NO_TODOS.has(data.kind) && (selected || data.comments.length > 0 || data.notes.length > 0) && todos}
    </div>
  )
}

type TodosProps = { nodeId: string; comments: NodeComment[]; notes: NodeNote[]; inside: boolean }

/** Задачи карточки: «+» добавляет новую и раскрывает список, «−» сворачивает. */
function NodeTodos({ nodeId, comments, notes, inside }: TodosProps) {
  const projectId = useContext(MapProjectContext)
  const { dispatch } = useProjects()
  const [open, setOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [focusId, setFocusId] = useState<string | null>(null)

  const filled = comments.filter((comment) => comment.text.trim() || comment.body?.trim())
  const done = filled.filter((comment) => comment.done).length
  const pending = comments.filter((comment) => !comment.done && (comment.text.trim() || comment.body?.trim()))

  // Клики и выделение текста внутри блока не должны выделять или тащить узел.
  const stop = (event: MouseEvent) => event.stopPropagation()

  const addTodo = () => {
    // Брошенные пустые задачи убираем, чтобы не копились.
    comments
      .filter((comment) => !comment.text.trim() && !comment.body?.trim())
      .forEach((comment) => dispatch({ type: 'comment/delete', projectId, nodeId, commentId: comment.id }))
    const id = uid('c')
    dispatch({ type: 'comment/add', projectId, nodeId, text: '', id, atEnd: true })
    setFocusId(id)
    setOpen(true)
  }

  return (
    <div className={`node-todos nodrag nopan nowheel ${inside ? 'is-inside' : 'is-outside'} ${open || notesOpen ? 'is-open' : ''}`} onClick={stop} onDoubleClick={stop}>
      <div className="todo-bar">
        {/* Надпись разворачивает список: иначе выполненные задачи, скрытые в свёрнутом виде, было бы не открыть. */}
        <button
          type="button"
          className="todo-label"
          onClick={() => filled.length > 0 && setOpen((value) => !value)}
          aria-expanded={open}
          title={filled.length > 0 ? (open ? 'Свернуть задачи' : 'Показать все задачи') : undefined}
        >
          Задачи{filled.length > 0 && <b>{done}/{filled.length}</b>}
        </button>
        <div className="todo-actions">
          {open && (
            <button type="button" className="todo-btn" onClick={() => setOpen(false)} aria-label="Свернуть задачи" title="Свернуть">
              <Minus size={14} strokeWidth={2.4} />
            </button>
          )}
          <button type="button" className="todo-btn is-primary" onClick={addTodo} aria-label="Добавить задачу" title="Добавить задачу">
            <Plus size={14} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {open ? (
        comments.length > 0 && (
          <ul className="todo-list">
            {comments.map((comment) => (
              <TodoItem
                key={comment.id}
                comment={comment}
                autoFocus={comment.id === focusId}
                onToggle={() => dispatch({ type: 'comment/toggle', projectId, nodeId, commentId: comment.id })}
                onDelete={() => dispatch({ type: 'comment/delete', projectId, nodeId, commentId: comment.id })}
                onCommit={(patch) => dispatch({ type: 'comment/edit', projectId, nodeId, commentId: comment.id, patch })}
                onNext={addTodo}
              />
            ))}
          </ul>
        )
      ) : (
        pending.length > 0 && (
          <ul className="todo-preview" onClick={() => setOpen(true)} title="Открыть задачи">
            {pending.slice(0, MAX_PREVIEW).map((comment) => (
              <li key={comment.id}>
                <button
                  type="button"
                  className="todo-check"
                  onClick={(event) => {
                    event.stopPropagation()
                    dispatch({ type: 'comment/toggle', projectId, nodeId, commentId: comment.id })
                  }}
                  aria-label="Отметить выполненной"
                />
                <div className="todo-preview-text">
                  {comment.text && <span>{comment.text}</span>}
                  {comment.body?.trim() && <small>{comment.body}</small>}
                </div>
              </li>
            ))}
            {pending.length > MAX_PREVIEW && <li className="todo-more">ещё {pending.length - MAX_PREVIEW}</li>}
          </ul>
        )
      )}

      <NodeNotes nodeId={nodeId} notes={notes} open={notesOpen} setOpen={setNotesOpen} />
    </div>
  )
}

type NotesProps = { nodeId: string; notes: NodeNote[]; open: boolean; setOpen: (open: boolean) => void }

/** Комментарии карточки — обсуждение без галочек; на прогресс не влияют. */
function NodeNotes({ nodeId, notes, open, setOpen }: NotesProps) {
  const projectId = useContext(MapProjectContext)
  const { dispatch } = useProjects()
  const profile = useProfile()
  const [draft, setDraft] = useState('')
  const inputRef = useAutoGrow(draft)
  const focusInput = useRef(false)

  useEffect(() => {
    if (open && focusInput.current) {
      focusInput.current = false
      inputRef.current?.focus()
    }
  }, [open, inputRef])

  const startWriting = () => {
    if (open) inputRef.current?.focus()
    else {
      focusInput.current = true
      setOpen(true)
    }
  }

  const send = () => {
    const text = draft.trim()
    if (!text) return
    dispatch({ type: 'note/add', projectId, nodeId, text, author: profile.name })
    setDraft('')
  }

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter — отправить, Shift+Enter — новая строка, Esc — закончить.
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send()
    } else if (event.key === 'Escape') {
      ;(event.target as HTMLElement).blur()
    }
  }

  const last = notes[notes.length - 1]

  return (
    <div className="node-notes">
      <div className="todo-bar">
        <button
          type="button"
          className="todo-label"
          onClick={() => notes.length > 0 && setOpen(!open)}
          aria-expanded={open}
          title={notes.length > 0 ? (open ? 'Свернуть комментарии' : 'Показать комментарии') : undefined}
        >
          <MessageSquare size={12} strokeWidth={2.2} /> Комментарии{notes.length > 0 && <b>{notes.length}</b>}
        </button>
        <div className="todo-actions">
          {open && (
            <button type="button" className="todo-btn" onClick={() => setOpen(false)} aria-label="Свернуть комментарии" title="Свернуть">
              <Minus size={14} strokeWidth={2.4} />
            </button>
          )}
          <button type="button" className="todo-btn" onClick={startWriting} aria-label="Написать комментарий" title="Написать комментарий">
            <Plus size={14} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {open ? (
        <>
          {notes.length > 0 && (
            <ul className="note-list">
              {notes.map((note) => (
                <li key={note.id} className="note-item">
                  <div className="note-meta">
                    <span className="note-avatar">{initials(note.author)}</span>
                    <b>{note.author}</b>
                    <small>{formatDateTime(note.createdAt)}</small>
                    <button
                      type="button"
                      className="todo-btn note-delete"
                      onClick={() => dispatch({ type: 'note/delete', projectId, nodeId, noteId: note.id })}
                      aria-label="Удалить комментарий"
                      title="Удалить"
                    >
                      <X size={12} strokeWidth={2.4} />
                    </button>
                  </div>
                  <p>{note.text}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="note-compose">
            <textarea
              ref={inputRef}
              className="note-input"
              rows={1}
              value={draft}
              placeholder="Написать комментарий…"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKey}
              aria-label="Текст комментария"
            />
            <button type="button" className="todo-btn is-primary" onClick={send} disabled={!draft.trim()} aria-label="Отправить комментарий" title="Отправить (Enter)">
              <Send size={13} strokeWidth={2.2} />
            </button>
          </div>
        </>
      ) : (
        last && (
          <button type="button" className="note-preview" onClick={() => setOpen(true)} title="Открыть комментарии">
            <b>{last.author.split(' ')[0]}:</b> {last.text}
          </button>
        )
      )}
    </div>
  )
}

type TodoPatch = { text?: string; body?: string }

type TodoItemProps = {
  comment: NodeComment
  autoFocus: boolean
  onToggle: () => void
  onDelete: () => void
  onCommit: (patch: TodoPatch) => void
  onNext: () => void
}

/** Высота поля подстраивается под текст — пишите сколько угодно строк. */
function useAutoGrow(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const area = ref.current
    if (!area) return
    const fit = () => {
      area.style.height = '0px'
      area.style.height = `${area.scrollHeight}px`
    }
    fit()
    // Карточка расширяется при раскрытии — пересчитываем высоту под новую ширину.
    let width = area.clientWidth
    const observer = new ResizeObserver(() => {
      if (area.clientWidth === width) return
      width = area.clientWidth
      fit()
    })
    observer.observe(area)
    return () => observer.disconnect()
  }, [value])
  return ref
}

function TodoItem({ comment, autoFocus, onToggle, onDelete, onCommit, onNext }: TodoItemProps) {
  const [title, setTitle] = useState(comment.text)
  const [body, setBody] = useState(comment.body ?? '')
  const [expanded, setExpanded] = useState(autoFocus || Boolean(comment.body?.trim()))
  const [full, setFull] = useState(false)
  const itemRef = useRef<HTMLLIElement>(null)
  const titleRef = useAutoGrow(title)
  const bodyRef = useAutoGrow(body)

  // Текст поменяли снаружи (панель деталей, большой редактор) — подхватываем.
  const [synced, setSynced] = useState({ text: comment.text, body: comment.body ?? '' })
  if (synced.text !== comment.text || synced.body !== (comment.body ?? '')) {
    setSynced({ text: comment.text, body: comment.body ?? '' })
    setTitle(comment.text)
    setBody(comment.body ?? '')
  }

  useEffect(() => {
    if (autoFocus) titleRef.current?.focus()
  }, [autoFocus, titleRef])

  // После Enter в заголовке поле подробностей появляется — переводим в него курсор.
  const focusBody = useRef(false)
  useEffect(() => {
    if (expanded && focusBody.current) {
      focusBody.current = false
      bodyRef.current?.focus()
    }
  }, [expanded, bodyRef])

  const save = (nextTitle: string, nextBody: string) => {
    const text = nextTitle.trim()
    const details = nextBody.replace(/\s+$/, '')
    if (!text && !details.trim()) return onDelete()
    if (text !== comment.text || details !== (comment.body ?? '')) onCommit({ text, body: details })
  }

  // Текст сохраняется на каждом вводе; при уходе из задачи — подчищаем пробелы и удаляем пустую.
  // Проверяем, когда фокус ушёл из задачи целиком, а не при переходе между заголовком и заметкой.
  const onBlur = (event: FocusEvent) => {
    if (itemRef.current?.contains(event.relatedTarget as Node | null)) return
    if (full) return
    save(title, body)
  }

  const onTitleKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter в заголовке — перейти к подробностям; Ctrl/⌘+Enter — следующая задача; Esc — закончить.
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      if (title.trim() || body.trim()) onNext()
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      focusBody.current = true
      if (expanded) bodyRef.current?.focus()
      else setExpanded(true)
    } else if (event.key === 'Escape') {
      ;(event.target as HTMLElement).blur()
    }
  }

  const onBodyKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      onNext()
    } else if (event.key === 'Escape') {
      ;(event.target as HTMLElement).blur()
    }
  }

  return (
    <li ref={itemRef} className={`todo-item ${comment.done ? 'is-done' : ''} ${expanded ? 'is-expanded' : ''}`} onBlur={onBlur}>
      <div className="todo-row">
        <button
          type="button"
          className="todo-check"
          onClick={onToggle}
          aria-pressed={comment.done}
          aria-label={comment.done ? 'Вернуть в работу' : 'Отметить выполненной'}
        >
          {comment.done && <span className="check-mark" />}
        </button>
        <textarea
          ref={titleRef}
          className="todo-text"
          rows={1}
          value={title}
          placeholder="Заголовок задачи"
          maxLength={300}
          onChange={(event) => {
            setTitle(event.target.value)
            onCommit({ text: event.target.value })
          }}
          onKeyDown={onTitleKey}
          aria-label="Заголовок задачи"
        />
        <div className="todo-tools">
          <button
            type="button"
            className={`todo-tool ${expanded ? 'is-on' : ''}`}
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Скрыть подробности' : 'Показать подробности'}
            title={expanded ? 'Скрыть подробности' : 'Подробности'}
          >
            <ChevronDown size={13} />
          </button>
          <button type="button" className="todo-tool" onClick={() => setFull(true)} aria-label="Открыть в большом редакторе" title="Открыть на весь экран">
            <Maximize2 size={12} />
          </button>
          <button type="button" className="todo-tool is-danger" onClick={onDelete} aria-label="Удалить задачу" title="Удалить">
            <X size={13} />
          </button>
        </div>
      </div>

      {expanded ? (
        <textarea
          ref={bodyRef}
          className="todo-body"
          value={body}
          placeholder={'Подробности: заметки, шаги, ссылки…\nEnter — новая строка'}
          maxLength={20000}
          onChange={(event) => {
            setBody(event.target.value)
            onCommit({ body: event.target.value })
          }}
          onKeyDown={onBodyKey}
          aria-label="Подробности задачи"
        />
      ) : (
        body.trim() && (
          <button type="button" className="todo-body-preview" onClick={() => setExpanded(true)}>
            {body}
          </button>
        )
      )}

      {full &&
        createPortal(
          <TodoEditor
            title={title}
            body={body}
            onClose={(nextTitle, nextBody) => {
              setFull(false)
              setTitle(nextTitle)
              setBody(nextBody)
              save(nextTitle, nextBody)
            }}
          />,
          document.body,
        )}
    </li>
  )
}

type TodoEditorProps = { title: string; body: string; onClose: (title: string, body: string) => void }

/** Большой редактор задачи: для длинных заметок, на карточке тесно. */
function TodoEditor({ title, body, onClose }: TodoEditorProps) {
  const [draftTitle, setDraftTitle] = useState(title)
  const [draftBody, setDraftBody] = useState(body)
  const close = () => onClose(draftTitle, draftBody)

  return (
    <div className="todo-editor-portal" onClick={(event) => event.stopPropagation()}>
      <Modal
        title="Задача"
        size="md"
        onClose={close}
        footer={
          <button className="btn btn-primary" type="button" onClick={close}>
            Готово
          </button>
        }
      >
        <div className="form-stack">
          <input
            className="input todo-editor-title"
            value={draftTitle}
            maxLength={300}
            placeholder="Заголовок задачи"
            onChange={(event) => setDraftTitle(event.target.value)}
            aria-label="Заголовок задачи"
          />
          <textarea
            className="input todo-editor-body"
            value={draftBody}
            maxLength={20000}
            placeholder="Пишите всё, что нужно: подробности, шаги, ссылки, решения…"
            onChange={(event) => setDraftBody(event.target.value)}
            aria-label="Подробности задачи"
          />
        </div>
      </Modal>
    </div>
  )
}
