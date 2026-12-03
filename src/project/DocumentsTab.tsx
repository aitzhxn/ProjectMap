import { useState } from 'react'
import { ExternalLink, FileText, Plus, Trash2 } from 'lucide-react'
import { DocumentModal, ConfirmDialog } from '../ui/Modal'
import { EmptyState } from '../ui/primitives'
import { useToast } from '../ui/Toast'
import { useProjects } from '../store/projectsStore'
import { formatDay, hostOf } from '../lib/utils'
import type { Project, ProjectDocument } from '../types'

export function DocumentsTab({ project }: { project: Project }) {
  const { dispatch } = useProjects()
  const { showToast } = useToast()
  const [adding, setAdding] = useState(false)
  const [toDelete, setToDelete] = useState<ProjectDocument | null>(null)

  return (
    <div className="documents-tab">
      <div className="section-head">
        <div>
          <h2>Документы</h2>
          <p className="muted small">Ссылки на внешние файлы: ТЗ, макеты, отчёты.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Plus size={16} /> Добавить документ
        </button>
      </div>

      {project.documents.length === 0 ? (
        <EmptyState icon={<FileText size={24} />} title="Документов пока нет" text="Добавьте ссылку на первый документ проекта." />
      ) : (
        <ul className="doc-list">
          {project.documents.map((doc) => (
            <li key={doc.id} className="doc-item">
              <span className="doc-icon">
                <FileText size={18} />
              </span>
              <div className="doc-text">
                <strong>{doc.title}</strong>
                <small>
                  {hostOf(doc.url)} · добавлен {formatDay(doc.addedAt.slice(0, 10))}
                </small>
              </div>
              <a className="btn btn-ghost" href={doc.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={15} /> Открыть
              </a>
              <button className="icon-btn subtle" onClick={() => setToDelete(doc)} aria-label={`Удалить документ ${doc.title}`}>
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <DocumentModal
          onClose={() => setAdding(false)}
          onSubmit={(title, url) => {
            dispatch({ type: 'doc/add', projectId: project.id, title, url })
            showToast('Документ добавлен', 'success')
          }}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Удалить документ?"
          message={`Ссылка «${toDelete.title}» будет убрана из проекта. Сам файл останется во внешнем сервисе.`}
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            dispatch({ type: 'doc/delete', projectId: project.id, docId: toDelete.id })
            setToDelete(null)
          }}
        />
      )}
    </div>
  )
}
