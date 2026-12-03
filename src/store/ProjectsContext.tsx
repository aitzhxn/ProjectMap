import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { useToast } from '../ui/Toast'
import { projectsReducer } from './reducer'
import { ProjectsContext } from './projectsStore'
import { loadProjects, saveProjects } from './storage'

const SAVE_DEBOUNCE_MS = 250

export function ProjectsProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast()
  const [loaded] = useState(loadProjects)
  const [projects, dispatch] = useReducer(projectsReducer, loaded.projects)
  const warned = useRef(false)

  useEffect(() => {
    if (!loaded.warning || warned.current) return
    warned.current = true
    showToast(loaded.warning, 'warning')
  }, [loaded.warning, showToast])

  // Сохранение с задержкой: перетаскивание узла не пишет в localStorage на каждый кадр.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!saveProjects(projects)) {
        showToast('Не удалось сохранить изменения. Проверьте место в хранилище браузера.', 'error')
      }
    }, SAVE_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [projects, showToast])

  const value = useMemo(() => ({ projects, dispatch }), [projects])
  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>
}
