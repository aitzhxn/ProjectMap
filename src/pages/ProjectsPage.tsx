import { useMemo, useState } from 'react'
import { FolderKanban, Plus, Search, Settings, Trash2 } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { ProjectSettingsModal } from '../project/ProjectSettingsModal'
import { ConfirmDialog, PromptModal } from '../ui/Modal'
import { ProjectTile } from '../ui/ProjectTile'
import { EmptyState, ProgressBar, ProjectStatusBadge } from '../ui/primitives'
import { useToast } from '../ui/Toast'
import { useProjects } from '../store/projectsStore'
import { createBlankProject } from '../store/factories'
import { navigate, projectPath } from '../lib/router'
import { countedTasks } from '../lib/taskProgress'
import { pluralize, projectProgress } from '../lib/utils'
import type { Project } from '../types'
import { isWorkKind } from '../lib/labels'

export function ProjectsPage() {
  const { projects, dispatch } = useProjects()
  const { showToast } = useToast()
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [toDelete, setToDelete] = useState<Project | null>(null)
  const [editing, setEditing] = useState<Project | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? projects.filter((project) => project.name.toLowerCase().includes(q)) : projects
  }, [projects, query])

  return (
    <div className="page">
      <PageHeader
        title="Проекты"
        subtitle="Все проекты в одном списке. Откройте проект, чтобы увидеть карту и задачи."
        actions={
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus size={16} /> Новый проект
          </button>
        }
      />

      <div className="toolbar-row">
        <label className="search-input">
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск проекта" aria-label="Поиск проекта" />
        </label>
      </div>

      {projects.length === 0 ? (
        <EmptyState icon={<FolderKanban size={24} />} title="Проектов пока нет" text="Создайте проект и добавьте в него этапы на карте." action={<button className="btn btn-primary" onClick={() => setCreating(true)}>Создать проект</button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search size={22} />} title="Ничего не найдено" text={`По запросу «${query}» проектов нет.`} />
      ) : (
        <div className="card-grid">
          {filtered.map((project) => {
            const progress = projectProgress(project)
            const stages = project.nodes.filter((node) => isWorkKind(node.data.kind)).length
            return (
              <article key={project.id} className="project-card has-actions">
                <a className="project-card-link" href={`#${projectPath(project.id)}`} aria-label={`Открыть проект ${project.name}`}>
                  <div className="project-card-head">
                    <ProjectTile project={project} />
                    <ProjectStatusBadge status={project.status} />
                  </div>
                  <h3>{project.name}</h3>
                  <p className="muted">{pluralize(stages, 'этап', 'этапа', 'этапов')} · {pluralize(project.nodes.reduce((sum, node) => sum + countedTasks(node.data.comments).length, 0), 'задача', 'задачи', 'задач')}</p>
                  <div className="progress-line">
                    <ProgressBar value={progress} tone={project.tone} />
                    <span>{progress}%</span>
                  </div>
                </a>
                <button className="icon-btn card-edit" onClick={() => setEditing(project)} aria-label={`Настроить проект ${project.name}`} title="Настройки проекта">
                  <Settings size={16} />
                </button>
                <button className="icon-btn card-delete" onClick={() => setToDelete(project)} aria-label={`Удалить проект ${project.name}`}>
                  <Trash2 size={16} />
                </button>
              </article>
            )
          })}
        </div>
      )}

      {creating && (
        <PromptModal
          title="Новый проект"
          label="Название проекта"
          placeholder="Например, CRM Platform"
          onClose={() => setCreating(false)}
          onSubmit={(name) => {
            const project = createBlankProject(name)
            dispatch({ type: 'project/add', project })
            showToast(`Проект «${name}» создан`, 'success')
            navigate(projectPath(project.id))
          }}
        />
      )}

      {editing && <ProjectSettingsModal project={editing} onClose={() => setEditing(null)} />}

      {toDelete && (
        <ConfirmDialog
          title="Удалить проект?"
          message={`Проект «${toDelete.name}» со всеми этапами, задачами и документами будет удалён. Это нельзя отменить.`}
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            dispatch({ type: 'project/delete', projectId: toDelete.id })
            showToast(`Проект «${toDelete.name}» удалён`)
            setToDelete(null)
          }}
        />
      )}
    </div>
  )
}
