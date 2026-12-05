import { useState } from 'react'
import { ArrowLeft, FolderX, Settings, Trash2 } from 'lucide-react'
import { PROJECT_STATUS_LABELS, PROJECT_STATUS_OPTIONS, PROJECT_TABS } from '../lib/labels'
import { navigate, projectPath } from '../lib/router'
import { projectProgress } from '../lib/utils'
import { useProject, useProjects } from '../store/projectsStore'
import { ConfirmDialog } from '../ui/Modal'
import { EmptyState, ProgressBar, ProjectStatusBadge, SelectField } from '../ui/primitives'
import { useToast } from '../ui/Toast'
import { DocumentsTab } from '../project/DocumentsTab'
import { MapTab } from '../project/MapTab'
import { ProjectSettingsModal } from '../project/ProjectSettingsModal'
import { TimelineTab } from '../project/TimelineTab'
import { ProjectTile } from '../ui/ProjectTile'
import type { ProjectStatus, ProjectTab } from '../types'

type Props = { projectId: string; tab: ProjectTab }

export function ProjectPage({ projectId, tab }: Props) {
  const project = useProject(projectId)
  const { dispatch } = useProjects()
  const { showToast } = useToast()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [settings, setSettings] = useState(false)

  if (!project) {
    return (
      <div className="page">
        <EmptyState
          icon={<FolderX size={24} />}
          title="Проект не найден"
          text="Возможно, его удалили или ссылка устарела."
          action={
            <button className="btn btn-primary" onClick={() => navigate('/projects')}>
              К списку проектов
            </button>
          }
        />
      </div>
    )
  }

  const progress = projectProgress(project)
  const isMap = tab === 'map'

  return (
    <div className={`project-page ${isMap ? 'is-map' : ''}`}>
      <header className="project-header">
        <div className="project-title">
          <button className="icon-btn" onClick={() => navigate('/projects')} aria-label="К списку проектов">
            <ArrowLeft size={18} />
          </button>
          <ProjectTile project={project} />
          <div>
            <h1>{project.name}</h1>
            <div className="project-meta">
              <ProjectStatusBadge status={project.status} />
              <div className="mini-progress">
                <ProgressBar value={progress} tone={project.tone} label="Прогресс проекта" />
                <span>{progress}%</span>
              </div>
            </div>
          </div>
        </div>

        <div className="project-actions">
          <div className="status-select">
            <SelectField<ProjectStatus>
              label="Статус проекта"
              value={project.status}
              options={PROJECT_STATUS_OPTIONS.map((value) => ({ value, label: PROJECT_STATUS_LABELS[value] }))}
              onChange={(status) => {
                dispatch({ type: 'project/status', projectId: project.id, status })
                showToast(`Статус: ${PROJECT_STATUS_LABELS[status]}`)
              }}
            />
          </div>
          <button className="icon-btn" onClick={() => setSettings(true)} aria-label="Настройки проекта" title="Настройки проекта">
            <Settings size={18} />
          </button>
          <button className="icon-btn danger-hover" onClick={() => setConfirmDelete(true)} aria-label="Удалить проект">
            <Trash2 size={18} />
          </button>
        </div>
      </header>

      <nav className="tabs" role="tablist" aria-label="Разделы проекта">
        {PROJECT_TABS.map((item) => (
          <a
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            href={`#${projectPath(project.id, item.id)}`}
            className={`tab ${tab === item.id ? 'is-active' : ''}`}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className={`tab-panel page-enter ${isMap ? 'is-map' : ''}`} key={`${project.id}-${tab}`}>
        {tab === 'map' && <MapTab key={project.id} project={project} />}
        {tab === 'timeline' && <TimelineTab project={project} />}
        {tab === 'documents' && <DocumentsTab project={project} />}
      </div>

      {settings && <ProjectSettingsModal project={project} onClose={() => setSettings(false)} />}

      {confirmDelete && (
        <ConfirmDialog
          title="Удалить проект?"
          message={`Проект «${project.name}» вместе с картой, задачами и документами будет удалён безвозвратно.`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            dispatch({ type: 'project/delete', projectId: project.id })
            showToast(`Проект «${project.name}» удалён`)
            navigate('/projects')
          }}
        />
      )}
    </div>
  )
}
