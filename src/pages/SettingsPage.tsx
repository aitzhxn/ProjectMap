import { useState, type FormEvent } from 'react'
import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { initials } from '../lib/utils'
import { saveProfile, useProfile } from '../store/profile'
import { setThemeMode, useThemeMode, type ThemeMode } from '../store/theme'
import { useProjects } from '../store/projectsStore'
import { Field } from '../ui/primitives'
import { useToast } from '../ui/Toast'

export function SettingsPage() {
  return (
    <div className="page">
      <PageHeader title="Настройки" subtitle="Профиль и внешний вид Project Map." />
      <ProfileForm />
      <AppearanceCard />
    </div>
  )
}

function ProfileForm() {
  const profile = useProfile()
  const { dispatch } = useProjects()
  const { showToast } = useToast()
  const [name, setName] = useState(profile.name)
  const [role, setRole] = useState(profile.role)
  const [error, setError] = useState('')

  const trimmedName = name.trim()
  const changed = trimmedName !== profile.name || role.trim() !== profile.role

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!trimmedName) return setError('Введите имя')
    if (trimmedName.length > 60) return setError('Не больше 60 символов')
    if (trimmedName !== profile.name) dispatch({ type: 'profile/rename', from: profile.name, to: trimmedName })
    saveProfile({ name: trimmedName, role })
    showToast('Профиль сохранён', 'success')
  }

  return (
    <form className="settings-card" onSubmit={submit} noValidate>
      <h2>Профиль</h2>
      <p>Имя подписывает ваши комментарии и ставится ответственным в новых этапах.</p>

      <div className="profile-preview" aria-hidden="true">
        <span className="avatar">{initials(trimmedName || '?')}</span>
        <div>
          <strong>{trimmedName || 'Без имени'}</strong>
          <span>{role.trim() || 'Должность не указана'}</span>
        </div>
      </div>

      <div className="form-stack">
        <Field label="Имя и фамилия" error={error}>
          <input
            className={`input ${error ? 'is-invalid' : ''}`}
            value={name}
            maxLength={60}
            placeholder="Например, Анна Иванова"
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError('')
            }}
          />
        </Field>
        <Field label="Должность">
          <input className="input" value={role} maxLength={60} placeholder="Например, Руководитель проекта" onChange={(event) => setRole(event.target.value)} />
        </Field>
      </div>

      <div className="settings-foot">
        <span className="field-hint">При смене имени оно обновится и там, где уже стоит: в ответственных и в авторах ваших комментариев.</span>
        <button className="btn btn-primary" type="submit" disabled={!changed}>
          <Check size={16} /> Сохранить
        </button>
      </div>
    </form>
  )
}

const THEMES: { value: ThemeMode; label: string; hint: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Светлая', hint: 'Всегда светлый интерфейс', icon: Sun },
  { value: 'dark', label: 'Тёмная', hint: 'Бережёт глаза вечером', icon: Moon },
  { value: 'system', label: 'Как в системе', hint: 'Следует настройке macOS или Windows', icon: Monitor },
]

/** Внешний вид: тема применяется сразу, без кнопки «Сохранить». */
function AppearanceCard() {
  const mode = useThemeMode()
  return (
    <section className="settings-card">
      <h2>Внешний вид</h2>
      <p>Тема меняется сразу и запоминается в этом браузере. Печать и PDF всегда в светлой теме.</p>
      <div className="theme-options" role="radiogroup" aria-label="Тема">
        {THEMES.map(({ value, label, hint, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            className={`theme-option theme-${value} ${mode === value ? 'is-active' : ''}`}
            onClick={() => setThemeMode(value)}
          >
            <span className="theme-preview" aria-hidden="true">
              <span />
              <span />
            </span>
            <span className="theme-label">
              <Icon size={15} /> {label}
            </span>
            <small>{hint}</small>
          </button>
        ))}
      </div>
    </section>
  )
}
