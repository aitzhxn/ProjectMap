import { useRef, useState, type ChangeEvent } from 'react'
import { CalendarDays, Download, FolderKanban, LayoutDashboard, Settings, Upload } from 'lucide-react'
import { downloadBackup, lastBackupAt, readBackup } from '../lib/backup'
import { useProfile } from '../store/profile'
import type { Route } from '../lib/router'
import { formatDateTime, initials, pluralize } from '../lib/utils'
import { useProjects } from '../store/projectsStore'
import type { Project } from '../types'
import { ConfirmDialog } from '../ui/Modal'
import { useToast } from '../ui/Toast'

type SidebarProps = {
  route: Route
  open: boolean
  projectCount: number
  onNavigate: () => void
}

export function Sidebar({ route, open, projectCount, onNavigate }: SidebarProps) {
  const items = [
    { page: 'overview', label: 'Обзор', path: '/overview', icon: LayoutDashboard },
    { page: 'projects', label: 'Проекты', path: '/projects', icon: FolderKanban, count: projectCount },
    { page: 'calendar', label: 'Календарь', path: '/calendar', icon: CalendarDays },
    { page: 'settings', label: 'Настройки', path: '/settings', icon: Settings },
  ] as const
  const profile = useProfile()

  return (
    <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="Навигация">
      <div className="brand">
        <img className="brand-mark" src="/logo.svg" alt="" />
        <div>
          <strong>Project Map</strong>
          <span>Карта проектов</span>
        </div>
      </div>

      <nav className="nav">
        {items.map((item) => {
          const active = route.page === item.page || (item.page === 'projects' && route.page === 'project')
          const Icon = item.icon
          return (
            <a
              key={item.page}
              href={`#${item.path}`}
              className={`nav-item ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={onNavigate}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{item.label}</span>
              {'count' in item && item.count !== undefined && <em>{item.count}</em>}
            </a>
          )
        })}
      </nav>

      <BackupBlock />

      <a href="#/settings" className="profile" onClick={onNavigate} title="Изменить профиль">
        <span className="avatar">{initials(profile.name)}</span>
        <div>
          <strong>{profile.name}</strong>
          {profile.role && <span>{profile.role}</span>}
        </div>
      </a>
    </aside>
  )
}

/** Резервная копия: всё хранится в браузере, поэтому даём скачать и восстановить данные файлом. */
function BackupBlock() {
  const { projects, dispatch } = useProjects()
  const { showToast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [lastAt, setLastAt] = useState(lastBackupAt)
  const [pending, setPending] = useState<{ projects: Project[]; exportedAt?: string } | null>(null)

  const download = () => {
    downloadBackup(projects)
    setLastAt(lastBackupAt())
    showToast(`Копия скачана: ${pluralize(projects.length, 'проект', 'проекта', 'проектов')}`, 'success')
  }

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // чтобы тот же файл можно было выбрать снова
    if (!file) return
    try {
      setPending(await readBackup(file))
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Не удалось прочитать файл', 'error')
    }
  }

  const restore = () => {
    if (!pending) return
    dispatch({ type: 'projects/replace', projects: pending.projects })
    showToast(`Восстановлено: ${pluralize(pending.projects.length, 'проект', 'проекта', 'проектов')}`, 'success')
    setPending(null)
    window.location.hash = '#/projects'
  }

  return (
    <div className="backup">
      <span className="backup-title">Резервная копия</span>
      <div className="backup-actions">
        <button className="btn btn-ghost btn-compact" type="button" onClick={download} title="Скачать все проекты одним файлом">
          <Download size={15} /> Скачать
        </button>
        <button className="btn btn-ghost btn-compact" type="button" onClick={() => fileRef.current?.click()} title="Восстановить проекты из файла копии">
          <Upload size={15} /> Загрузить
        </button>
      </div>
      <span className="backup-note">{lastAt ? `Последняя: ${formatDateTime(lastAt)}` : 'Копий ещё не было'}</span>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={pick} />

      {pending && (
        <ConfirmDialog
          title="Загрузить копию?"
          message={`В копии ${pluralize(pending.projects.length, 'проект', 'проекта', 'проектов')}${pending.exportedAt ? ` от ${formatDateTime(pending.exportedAt)}` : ''}. Текущие данные (${pluralize(projects.length, 'проект', 'проекта', 'проектов')}) будут заменены. Если они нужны — сначала скачайте копию.`}
          confirmLabel="Заменить"
          onCancel={() => setPending(null)}
          onConfirm={restore}
        />
      )}
    </div>
  )
}
