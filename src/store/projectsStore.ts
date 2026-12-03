import { createContext, useContext, type Dispatch } from 'react'
import type { Project } from '../types'
import type { Action } from './reducer'

export type ProjectsContextValue = {
  projects: Project[]
  dispatch: Dispatch<Action>
}

/**
 * Контекст живёт в отдельном модуле без компонентов и без импорта редьюсера по значению:
 * при горячей перезагрузке (правка редьюсера или провайдера) объект контекста не пересоздаётся,
 * и приложение не падает с «useProjects нужно вызывать внутри ProjectsProvider».
 */
export const ProjectsContext = createContext<ProjectsContextValue | null>(null)

export function useProjects(): ProjectsContextValue {
  const context = useContext(ProjectsContext)
  if (!context) throw new Error('useProjects нужно вызывать внутри ProjectsProvider')
  return context
}

export function useProject(projectId: string): Project | undefined {
  const { projects } = useProjects()
  return projects.find((project) => project.id === projectId)
}
