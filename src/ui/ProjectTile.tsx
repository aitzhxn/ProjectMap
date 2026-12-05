import { TONE_COLORS } from '../lib/labels'
import type { Project } from '../types'

type Props = { project: Pick<Project, 'name' | 'code' | 'tone' | 'cover'>; className?: string }

/** Плитка проекта: фото, если оно задано, иначе код на цвете проекта. */
export function ProjectTile({ project, className = '' }: Props) {
  if (project.cover) {
    return (
      <span className={`code-tile has-cover ${className}`}>
        <img src={project.cover} alt="" draggable={false} />
      </span>
    )
  }
  return (
    <span className={`code-tile ${className}`} style={{ background: TONE_COLORS[project.tone] }}>
      {project.code}
    </span>
  )
}
