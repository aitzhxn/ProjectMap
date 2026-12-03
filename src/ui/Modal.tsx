import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { isValidHttpUrl } from '../lib/utils'
import { Field } from './primitives'

type ModalProps = {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md'
}

export function Modal({ title, description, onClose, children, footer, size = 'sm' }: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialogRef.current?.querySelector<HTMLElement>('input, textarea, select, button')?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [])

  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={dialogRef} className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  )
}

type ConfirmProps = {
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ title, message, confirmLabel = 'Удалить', onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Отмена
          </button>
          <button className="btn btn-danger" type="button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-body">
        <span className="confirm-icon">
          <AlertTriangle size={20} />
        </span>
        <p>{message}</p>
      </div>
    </Modal>
  )
}

type PromptProps = {
  title: string
  label: string
  placeholder?: string
  submitLabel?: string
  onSubmit: (value: string) => void
  onClose: () => void
}

export function PromptModal({ title, label, placeholder, submitLabel = 'Создать', onSubmit, onClose }: PromptProps) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const next = value.trim()
    if (!next) {
      setError('Введите название')
      return
    }
    if (next.length > 80) {
      setError('Не больше 80 символов')
      return
    }
    onSubmit(next)
    onClose()
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" type="submit" form="prompt-form">
            {submitLabel}
          </button>
        </>
      }
    >
      <form id="prompt-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        <Field label={label} error={error}>
          <input
            className={`input ${error ? 'is-invalid' : ''}`}
            value={value}
            placeholder={placeholder}
            onChange={(event) => {
              setValue(event.target.value)
              if (error) setError('')
            }}
            autoFocus
          />
        </Field>
      </form>
    </Modal>
  )
}

type DocumentModalProps = {
  onSubmit: (title: string, url: string) => void
  onClose: () => void
}

export function DocumentModal({ onSubmit, onClose }: DocumentModalProps) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [errors, setErrors] = useState<{ title?: string; url?: string }>({})

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: { title?: string; url?: string } = {}
    if (!title.trim()) nextErrors.title = 'Укажите название'
    if (!isValidHttpUrl(url.trim())) nextErrors.url = 'Нужна ссылка, начинающаяся с http:// или https://'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit(title.trim(), url.trim())
    onClose()
  }

  return (
    <Modal
      title="Добавить документ"
      description="Ссылка на документ в Google Docs, Notion, Figma и т. п."
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" type="submit" form="document-form">
            Добавить
          </button>
        </>
      }
    >
      <form id="document-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        <Field label="Название" error={errors.title}>
          <input className={`input ${errors.title ? 'is-invalid' : ''}`} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Например, ТЗ на модуль оплаты" autoFocus />
        </Field>
        <Field label="Ссылка" error={errors.url}>
          <input className={`input ${errors.url ? 'is-invalid' : ''}`} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" inputMode="url" />
        </Field>
      </form>
    </Modal>
  )
}
