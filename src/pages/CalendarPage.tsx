import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useProjects } from '../store/projectsStore'
import { projectPath } from '../lib/router'
import { toIsoDay, todayIso } from '../lib/utils'
import type { MapNode, Project } from '../types'
import { isWorkKind } from '../lib/labels'

type CalendarEvent = { id: string; date: string; label: string; kind: 'start' | 'due' | 'checkpoint'; href: string }

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MAX_EVENTS_PER_DAY = 3

export function CalendarPage() {
  const { projects } = useProjects()
  const now = new Date()
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() })

  const eventsByDay = useMemo(() => buildEvents(projects), [projects])
  const days = useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor])
  const today = todayIso()
  const monthTitle = new Date(cursor.year, cursor.month, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })

  const shift = (delta: number) =>
    setCursor((current) => {
      const date = new Date(current.year, current.month + delta, 1)
      return { year: date.getFullYear(), month: date.getMonth() }
    })

  return (
    <div className="page">
      <PageHeader title="Календарь" subtitle="Старты и дедлайны этапов и контрольных точек." />

      <div className="calendar-head">
        <h2 className="capitalize">{monthTitle}</h2>
        <div className="calendar-nav">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Предыдущий месяц">
            <ChevronLeft size={18} />
          </button>
          <button className="btn btn-ghost" onClick={() => setCursor({ year: now.getFullYear(), month: now.getMonth() })}>
            Сегодня
          </button>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Следующий месяц">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="calendar-legend">
        <span><i className="dot dot-start" /> Старт</span>
        <span><i className="dot dot-due" /> Дедлайн</span>
        <span><i className="dot dot-checkpoint" /> Контрольная точка</span>
      </div>

      <div className="calendar">
        {WEEKDAYS.map((day) => (
          <div key={day} className="calendar-weekday">{day}</div>
        ))}
        {days.map((day) => {
          const events = eventsByDay.get(day.iso) ?? []
          const isToday = day.iso === today
          return (
            <div key={day.iso} className={`calendar-day ${day.inMonth ? '' : 'is-outside'} ${isToday ? 'is-today' : ''}`}>
              <span className="calendar-number">{day.date.getDate()}</span>
              <div className="calendar-events">
                {events.slice(0, MAX_EVENTS_PER_DAY).map((event) => (
                  <a key={event.id} href={`#${event.href}`} className={`calendar-event kind-${event.kind}`} title={event.label}>
                    {event.label}
                  </a>
                ))}
                {events.length > MAX_EVENTS_PER_DAY && <span className="muted small">ещё {events.length - MAX_EVENTS_PER_DAY}</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function buildEvents(projects: Project[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>()
  const push = (date: string, event: CalendarEvent) => {
    if (!date) return
    const list = map.get(date) ?? []
    list.push(event)
    map.set(date, list)
  }

  projects.forEach((project) => {
    project.nodes.forEach((node: MapNode) => {
      if (!isWorkKind(node.data.kind) && node.data.kind !== 'checkpoint') return
      const href = projectPath(project.id, 'map')
      const name = node.data.title
      if (isWorkKind(node.data.kind)) {
        push(node.data.startDate, { id: `${node.id}-start`, date: node.data.startDate, label: `Старт: ${name}`, kind: 'start', href })
        push(node.data.dueDate, { id: `${node.id}-due`, date: node.data.dueDate, label: `Дедлайн: ${name}`, kind: 'due', href })
      } else {
        push(node.data.dueDate, { id: `${node.id}-cp`, date: node.data.dueDate, label: `${name}`, kind: 'checkpoint', href })
      }
    })
  })
  return map
}

type GridDay = { iso: string; date: Date; inMonth: boolean }

function buildMonthGrid(year: number, month: number): GridDay[] {
  const first = new Date(year, month, 1)
  // Неделя начинается с понедельника.
  const offset = (first.getDay() + 6) % 7
  const start = new Date(year, month, 1 - offset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    return { iso: toIsoDay(date), date, inMonth: date.getMonth() === month }
  })
}
