import { useRef, useState, type FormEvent } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { TONE_COLORS, TONE_LABELS, TONE_OPTIONS } from '../lib/labels'
import { checkImageFile } from '../lib/image'
import { useProjects } from '../store/projectsStore'
import type { ProjectPatch } from '../store/reducer'
import type { NodeTone, Project } from '../types'
import { Modal } from '../ui/Modal'
import { Field } from '../ui/primitives'
import { ProjectTile } from '../ui/ProjectTile'
import { CoverEditor } from './CoverEditor'

type Props = { project: Project; onClose: () => void }

/** Настройки проекта: название, код на плитке, цвет и фото. */
export function ProjectSettingsModal({ project, onClose }: Props) {
  const { dispatch } = useProjects()
  const fileInput = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(project.name)
  const [code, setCode] = useState(project.code)
  const [tone, setTone] = useState<NodeTone>(project.tone)
  const [cover, setCover] = useState<string | null>(project.cover ?? null)
  const [errors, setErrors] = useState<{ name?: string; cover?: string }>({})
  /** Файл, который сейчас кадрируется; пока он не null, показан редактор кадра. */
  const [pending, setPending] = useState<File | null>(null)

  const pickFile = (file: File | undefined) => {
    if (!file) return
    const problem = checkImageFile(file)
    if (problem) {
      setErrors((current) => ({ ...current, cover: problem }))
      return
    }
    setErrors((current) => ({ ...current, cover: undefined }))
    setPending(file)
  }

  const save = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setErrors({ name: 'Укажите название' })
      return
    }
    const patch: ProjectPatch = {
      name: trimmed,
      code: code.trim().slice(0, 3).toUpperCase() || trimmed.slice(0, 2).toUpperCase(),
      tone,
    }
    // Фото меняем только если его правили: null — убрать, строка — новое.
    if (cover !== (project.cover ?? null)) patch.cover = cover
    dispatch({ type: 'project/update', projectId: project.id, patch })
    onClose()
  }

  const previewProject = { name, code: code || name.slice(0, 2).toUpperCase(), tone, cover: cover ?? undefined }

  return (
    <Modal
      title="Настройки проекта"
      size="md"
      description="Название, код и цвет проекта, а также фото, которое показывается в списке и на карточке."
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" type="submit" form="project-settings-form">
            Сохранить
          </button>
        </>
      }
    >
      <form id="project-settings-form" className="form-stack" onSubmit={save} noValidate>
        <div className="project-settings-preview">
          <ProjectTile project={previewProject} className="is-large" />
          <div className="project-settings-photo">
            <span className="field-label">Фото</span>
            <div className="project-settings-photo-actions">
              <button type="button" className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
                <ImagePlus size={15} /> {cover ? 'Заменить фото' : 'Загрузить фото'}
              </button>
              {cover && (
                <button type="button" className="btn btn-ghost" onClick={() => setCover(null)}>
                  <Trash2 size={15} /> Убрать
                </button>
              )}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                pickFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            {errors.cover && <span className="field-error">{errors.cover}</span>}
          </div>
        </div>

        {pending && (
          <CoverEditor
            file={pending}
            onApply={(dataUrl) => {
              setCover(dataUrl)
              setPending(null)
            }}
            onCancel={() => setPending(null)}
          />
        )}

        <Field label="Название" error={errors.name}>
          <input className={`input ${errors.name ? 'is-invalid' : ''}`} value={name} maxLength={80} onChange={(event) => setName(event.target.value)} autoFocus />
        </Field>

        <Field label="Код на плитке" hint="До трёх символов, если фото не задано">
          <input className="input" value={code} maxLength={3} onChange={(event) => setCode(event.target.value.toUpperCase())} />
        </Field>

        <div className="field">
          <span className="field-label">Цвет</span>
          <div className="tone-swatches" role="radiogroup" aria-label="Цвет проекта">
            {TONE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={tone === option}
                aria-label={TONE_LABELS[option]}
                title={TONE_LABELS[option]}
                className={`tone-swatch ${tone === option ? 'is-on' : ''}`}
                style={{ background: TONE_COLORS[option] }}
                onClick={() => setTone(option)}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  )
}
