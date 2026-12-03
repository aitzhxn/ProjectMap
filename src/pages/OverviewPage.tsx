import { useMemo } from 'react'
import { ArrowRight, CalendarClock, FolderKanban, Plus } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useProjects } from '../store/projectsStore'
import { navigate, projectPath } from '../lib/router'
import { collectComments, upcomingDeadlines } from '../lib/selectors'
import { STAGE_STATUS_LABELS, PROJECT_STATUS_LABELS, isWorkKind } from '../lib/labels'
import { formatDay, isOverdue, pluralize, projectProgress, todayIso } from '../lib/utils'
import { EmptyState, ProgressBar, ProjectStatusBadge } from '../ui/primitives'

export function OverviewPage() {
  const { projects } = useProjects()

  const stats = useMemo(() => {
    const stages = projects.flatMap((project) => project.nodes.filter((node) => isWorkKind(node.data.kind)))
    const today = todayIso()
    return {
      activeProjects: projects.filter((project) => project.status === 'active').length,
      inProgress: stages.filter((node) => node.data.status === 'in_progress').length,
      openComments: collectComments(projects).filter((ref) => !ref.done).length,
      overdue: stages.filter((node) => node.data.status !== 'done' && node.data.dueDate && node.data.dueDate < today).length,
    }
  }, [projects])

  const deadlines = useMemo(() => upcomingDeadlines(projects).filter((item) => item.node.data.status !== 'done').slice(0, 6), [projects])

  return (
    <div className="page">
      <PageHeader
        title="Обзор"
        subtitle={`Открытых задач во всех проектах: ${stats.openComments}`}
        actions={
          <button className="btn btn-primary" onClick={() => navigate('/projects')}>
            <Plus size={16} /> Новый проект
          </button>
        }
      />

      <section className="stat-grid" aria-label="Сводка">
        <StatCard label="Активные проекты" value={stats.activeProjects} />
        <StatCard label="Этапы в работе" value={stats.inProgress} />
        <StatCard label="Открытые задачи" value={stats.openComments} />
        <StatCard label="Просроченные этапы" value={stats.overdue} tone={stats.overdue > 0 ? 'danger' : undefined} />
      </section>

      <div className="two-column">
        <section className="section">
          <div className="section-head">
            <h2>Проекты</h2>
            <a href="#/projects" className="link-btn">
              Все проекты <ArrowRight size={14} />
            </a>
          </div>
          {projects.length === 0 ? (
            <EmptyState icon={<FolderKanban size={24} />} title="Проектов пока нет" text="Создайте первый проект, чтобы начать." action={<button className="btn btn-primary" onClick={() => navigate('/projects')}>Перейти к проектам</button>} />
          ) : (
            <div className="card-grid">
              {projects.map((project) => {
                const progress = projectProgress(project)
                const stages = project.nodes.filter((node) => isWorkKind(node.data.kind)).length
                return (
                  <a key={project.id} className="project-card" href={`#${projectPath(project.id)}`}>
                    <div className="project-card-head">
                      <span className="code-tile" style={{ background: `var(--tone-${project.tone})` }}>{project.code}</span>
                      <ProjectStatusBadge status={project.status} />
                    </div>
                    <h3>{project.name}</h3>
                    <p className="muted">{pluralize(stages, 'этап', 'этапа', 'этапов')}</p>
                    <div className="progress-line">
                      <ProgressBar value={progress} tone={project.tone} />
                      <span>{progress}%</span>
                    </div>
                  </a>
                )
              })}
            </div>
          )}
        </section>

        <section className="section">
          <div className="section-head">
            <h2>Ближайшие дедлайны</h2>
            <CalendarClock size={18} className="muted-icon" />
          </div>
          {deadlines.length === 0 ? (
            <p className="muted">Ближайших дедлайнов нет.</p>
          ) : (
            <ul className="deadline-list">
              {deadlines.map((item) => {
                const overdue = isOverdue(item.date, item.node.data.status === 'done')
                return (
                  <li key={item.node.id}>
                    <a href={`#${projectPath(item.project.id)}`} className="deadline-item">
                      <span className={`deadline-date ${overdue ? 'is-overdue' : ''}`}>{formatDay(item.date)}</span>
                      <span className="deadline-text">
                        <strong>{item.node.data.title}</strong>
                        <small>
                          {item.project.name} · {STAGE_STATUS_LABELS[item.node.data.status]}
                        </small>
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="muted small">Проектов на паузе: {projects.filter((project) => project.status === 'paused').length} · {PROJECT_STATUS_LABELS.done}: {projects.filter((project) => project.status === 'done').length}</p>
        </section>
      </div>
    </div>
  )
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: 'danger' }) {
  return (
    <div className={`stat-card ${tone === 'danger' ? 'is-danger' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
