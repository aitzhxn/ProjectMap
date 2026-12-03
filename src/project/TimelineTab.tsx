import { useMemo, type CSSProperties } from 'react'
import { GanttChart } from 'lucide-react'
import { STAGE_STATUS_TONE, TONE_COLORS } from '../lib/labels'
import { dayDiff, formatDay, parseDay, stageNodes, toIsoDay, todayIso } from '../lib/utils'
import { EmptyState, StatusBadge } from '../ui/primitives'
import type { Project } from '../types'

export function TimelineTab({ project }: { project: Project }) {
  const stages = useMemo(() => stageNodes(project.nodes), [project.nodes])
  const dated = stages.filter((node) => parseDay(node.data.startDate) !== null && parseDay(node.data.dueDate) !== null)

  if (stages.length === 0) {
    return <EmptyState icon={<GanttChart size={24} />} title="Этапов пока нет" text="Добавьте этапы на карте, и они появятся в хронологии." />
  }

  const starts = dated.map((node) => parseDay(node.data.startDate) as number)
  const ends = dated.map((node) => parseDay(node.data.dueDate) as number)
  const min = starts.length ? Math.min(...starts) : 0
  const max = ends.length ? Math.max(...ends) : 1
  const span = Math.max(1, dayDiff(min, max))
  const today = parseDay(todayIso())
  const todayPct = today !== null && today >= min && today <= max ? (dayDiff(min, today) / span) * 100 : null

  return (
    <div className="timeline">
      <div className="timeline-head">
        <div>
          <h2>Хронология этапов</h2>
          {dated.length > 0 && (
            <p className="muted small">
              {formatDay(toIsoDay(new Date(min)))} — {formatDay(toIsoDay(new Date(max)))}
            </p>
          )}
        </div>
        {todayPct !== null && <span className="today-chip">Сегодня</span>}
      </div>

      <div className="timeline-rows">
        {stages.map((node, index) => {
          const start = parseDay(node.data.startDate)
          const end = parseDay(node.data.dueDate)
          const hasDates = start !== null && end !== null
          const left = hasDates ? (dayDiff(min, start) / span) * 100 : 0
          const width = hasDates ? Math.max(2, (dayDiff(start, end) / span) * 100) : 0
          return (
            <div key={node.id} className="timeline-row" style={{ animationDelay: `${index * 60}ms` }}>
              <div className="timeline-label">
                <span className="timeline-index">{index + 1}</span>
                <div>
                  <strong>{node.data.title}</strong>
                  <small>
                    {node.data.assignee || 'Без ответственного'} · {hasDates ? `${formatDay(node.data.startDate)} – ${formatDay(node.data.dueDate)}` : 'Даты не заданы'}
                  </small>
                </div>
                <StatusBadge status={node.data.status} />
              </div>
              <div className="timeline-track">
                {todayPct !== null && <span className="today-line" style={{ left: `${todayPct}%` }} />}
                {hasDates ? (
                  <div
                    className={`timeline-bar tone-${STAGE_STATUS_TONE[node.data.status]}`}
                    style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, '--tone': TONE_COLORS[node.data.tone] } as CSSProperties}
                    title={`${node.data.title}: ${node.data.progress}%`}
                  >
                    <span style={{ width: `${node.data.progress}%` }} />
                  </div>
                ) : (
                  <span className="muted small timeline-empty">Добавьте даты в панели этапа</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
