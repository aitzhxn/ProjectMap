import { useState } from 'react'
import { Menu, LayoutGrid } from 'lucide-react'
import './App.css'
import { Sidebar } from './components/Sidebar'
import { CalendarPage } from './pages/CalendarPage'
import { OverviewPage } from './pages/OverviewPage'
import { ProjectPage } from './pages/ProjectPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { useRoute } from './lib/router'
import { ProjectsProvider } from './store/ProjectsContext'
import { useProjects } from './store/projectsStore'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { ToastProvider } from './ui/Toast'

function Workspace() {
  const route = useRoute()
  const { projects } = useProjects()
  const [navOpen, setNavOpen] = useState(false)

  const noScroll = route.page === 'project' && route.tab === 'map'
  const pageKey = route.page === 'project' ? `project-${route.projectId}` : route.page

  return (
    <div className="app-shell">
      <Sidebar
        route={route}
        open={navOpen}
        projectCount={projects.length}
        onNavigate={() => setNavOpen(false)}
      />
      {navOpen && <button className="nav-scrim" aria-label="Закрыть меню" onClick={() => setNavOpen(false)} />}

      <main className="workspace">
        <div className="mobile-bar">
          <button className="icon-btn" onClick={() => setNavOpen((open) => !open)} aria-label="Открыть меню">
            <Menu size={20} />
          </button>
          <span className="mobile-title">
            <LayoutGrid size={16} /> Project Map
          </span>
        </div>

        <div className={`page-scroll ${noScroll ? 'no-scroll' : ''}`}>
          <div className="page-enter" key={pageKey}>
            {route.page === 'overview' && <OverviewPage />}
            {route.page === 'projects' && <ProjectsPage />}
            {route.page === 'project' && <ProjectPage projectId={route.projectId} tab={route.tab} />}
            {route.page === 'calendar' && <CalendarPage />}
          </div>
        </div>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <ProjectsProvider>
          <Workspace />
        </ProjectsProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}
