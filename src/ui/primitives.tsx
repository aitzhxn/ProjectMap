import type { FocusEvent, ReactNode } from 'react'
import { TONE_COLORS, STAGE_STATUS_LABELS, STAGE_STATUS_TONE, PROJECT_STATUS_LABELS } from '../lib/labels'
import { initials } from '../lib/utils'
import type { NodeTone, ProjectStatus, StageStatus } from '../types'

export function ProgressBar({ value, tone = 'violet', label }: { value: number; tone?: NodeTone; label?: string }) {
  const clamped = Math.min(100, Math.max(0, value))
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped} aria-label={label}>
      <span style={{ width: `${clamped}%`, background: TONE_COLORS[tone] }} />
    </div>
  )
}

export function StatusBadge({ status }: { status: StageStatus }) {
  return <span className={`badge badge-${STAGE_STATUS_TONE[status]}`}>{STAGE_STATUS_LABELS[status]}</span>
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const tone = status === 'active' ? 'green' : status === 'paused' ? 'orange' : 'gray'
  return <span className={`badge badge-${tone}`}>{PROJECT_STATUS_LABELS[status]}</span>
}

export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span className={`avatar ${small ? 'is-small' : ''}`} title={name}>
      {initials(name)}
    </span>
  )
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

type FieldProps = { label: string; hint?: string; error?: string; children: ReactNode }
export function Field({ label, hint, error, children }: FieldProps) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}

/** Текстовое поле, которое сохраняет значение при уходе фокуса или Enter, а не на каждую букву. */
export function TextField({
  label,
  value,
  onCommit,
  placeholder,
  required = false,
  multiline = false,
}: {
  label: string
  value: string
  onCommit: (value: string) => void
  placeholder?: string
  required?: boolean
  multiline?: boolean
}) {
  return <CommitInput key={value} label={label} value={value} onCommit={onCommit} placeholder={placeholder} required={required} multiline={multiline} />
}

function CommitInput({ label, value, onCommit, placeholder, required, multiline }: {
  label: string
  value: string
  onCommit: (value: string) => void
  placeholder?: string
  required: boolean
  multiline: boolean
}) {
  const commit = (draft: string, input: HTMLInputElement | HTMLTextAreaElement) => {
    const next = draft.trim()
    if (required && !next) {
      input.value = value
      return
    }
    if (next !== value) onCommit(next)
  }

  const shared = {
    defaultValue: value,
    placeholder,
    onBlur: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => commit(event.target.value, event.target),
  }

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {multiline ? (
        <textarea className="input" rows={3} {...shared} />
      ) : (
        <input
          className="input"
          {...shared}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
      )}
    </label>
  )
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  disabled?: boolean
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select className="input" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={value === option.value ? 'is-active' : ''}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
