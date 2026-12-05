import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, X } from 'lucide-react'
import { cropCover, loadImage, type CropView, type LoadedImage } from '../lib/image'

/** Сторона кадра на экране, CSS-пикселей. Итоговое фото вырезается из того же квадрата. */
const FRAME = 240
const MAX_ZOOM = 4

type Props = {
  file: File
  onApply: (dataUrl: string) => void
  onCancel: () => void
}

/**
 * Ограничивает положение картинки. Если картинка по оси больше кадра — не даём уехать за край (нет пустых полей);
 * если меньше — центрируем по этой оси (поля заполнятся белым).
 */
function clampView(view: CropView, width: number, height: number): CropView {
  const axis = (position: number, size: number) => (size >= FRAME ? Math.min(0, Math.max(FRAME - size, position)) : (FRAME - size) / 2)
  return {
    scale: view.scale,
    x: axis(view.x, width * view.scale),
    y: axis(view.y, height * view.scale),
  }
}

/** Масштаб, при котором короткая сторона картинки ровно заполняет кадр. */
function baseScale(width: number, height: number) {
  return FRAME / Math.min(width, height)
}

/** Положение по центру кадра при заданном масштабе. */
function centered(width: number, height: number, scale: number): CropView {
  return { scale, x: (FRAME - width * scale) / 2, y: (FRAME - height * scale) / 2 }
}

/** Редактор кадра: картинку двигают мышью, масштаб — ползунком, «Готово» вырезает видимую часть. */
export function CoverEditor({ file, onApply, onCancel }: Props) {
  const [loaded, setLoaded] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [view, setView] = useState<CropView>({ scale: 1, x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ startX: number; startY: number; x: number; y: number } | null>(null)

  useEffect(() => {
    let active = true
    let current: LoadedImage | null = null
    loadImage(file)
      .then((result) => {
        current = result
        if (!active) return URL.revokeObjectURL(result.url)
        const { naturalWidth: w, naturalHeight: h } = result.img
        // Сначала центрируем: по короткой стороне картинка уже заполняет кадр.
        setView(centered(w, h, baseScale(w, h)))
        setZoom(1)
        setLoaded(result)
      })
      .catch((reason: Error) => setError(reason.message))
    return () => {
      active = false
      if (current) URL.revokeObjectURL(current.url)
    }
  }, [file])

  if (error) {
    return (
      <div className="cover-editor">
        <span className="field-error">{error}</span>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          <X size={15} /> Закрыть
        </button>
      </div>
    )
  }
  if (!loaded) return <div className="cover-editor muted">Открываем фото…</div>

  const { img } = loaded
  const { naturalWidth: w, naturalHeight: h } = img
  // Минимум масштаба — «вписать целиком»: длинная сторона ровно по кадру. Максимум — MAX_ZOOM от «заполнить».
  const fitZoom = Math.min(w, h) / Math.max(w, h)

  const fillFrame = () => {
    setZoom(1)
    setView(centered(w, h, baseScale(w, h)))
  }

  const fitFrame = () => {
    setZoom(fitZoom)
    setView(centered(w, h, baseScale(w, h) * fitZoom))
  }

  /** Меняет масштаб и сохраняет центр кадра на месте: зум не уводит картинку в сторону. */
  const changeZoom = (nextZoom: number) => {
    const scale = baseScale(w, h) * nextZoom
    const centerX = (FRAME / 2 - view.x) / view.scale
    const centerY = (FRAME / 2 - view.y) / view.scale
    setZoom(nextZoom)
    setView(clampView({ scale, x: FRAME / 2 - centerX * scale, y: FRAME / 2 - centerY * scale }, w, h))
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { startX: event.clientX, startY: event.clientY, x: view.x, y: view.y }
    setDragging(true)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current
    if (!start) return
    setView((current) =>
      clampView({ scale: current.scale, x: start.x + event.clientX - start.startX, y: start.y + event.clientY - start.startY }, w, h),
    )
  }

  const endDrag = () => {
    drag.current = null
    setDragging(false)
  }

  const apply = () => {
    onApply(cropCover(img, view, FRAME))
  }

  return (
    <div className="cover-editor">
      <div className="cover-editor-body">
        <div
          className={`cover-frame ${dragging ? 'is-dragging' : ''}`}
          style={{ width: FRAME, height: FRAME }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          role="img"
          aria-label="Кадр фото: перетащите, чтобы выбрать часть картинки"
        >
          <img
            src={loaded.url}
            alt=""
            draggable={false}
            style={{ left: view.x, top: view.y, width: w * view.scale, height: h * view.scale }}
          />
        </div>

        <div className="cover-editor-side">
          <span className="field-label">Как будет выглядеть</span>
          {/* Превью — тот же кадр, уменьшенный вдвое через CSS: без пересборки JPEG при каждом движении мыши. */}
          <div className="cover-editor-thumb">
            <img src={loaded.url} alt="" draggable={false} style={{ left: view.x / 2, top: view.y / 2, width: (w * view.scale) / 2, height: (h * view.scale) / 2 }} />
          </div>
        </div>
      </div>

      <div className="cover-modes">
        <button type="button" className={`btn btn-ghost ${zoom === 1 ? 'is-active' : ''}`} onClick={fillFrame}>
          Заполнить кадр
        </button>
        <button type="button" className={`btn btn-ghost ${zoom === fitZoom ? 'is-active' : ''}`} onClick={fitFrame}>
          Вписать целиком
        </button>
      </div>
      <label className="cover-zoom">
        <span className="field-label">Масштаб</span>
        <input type="range" min={fitZoom} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(event) => changeZoom(Number(event.target.value))} />
      </label>
      <p className="muted cover-hint">
        Перетащите картинку мышью, чтобы выбрать часть. «Вписать целиком» показывает всё фото, пустые места станут белыми.
      </p>

      <div className="cover-editor-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          <X size={15} /> Отмена
        </button>
        <button type="button" className="btn btn-primary" onClick={apply}>
          <Check size={15} /> Готово
        </button>
      </div>
    </div>
  )
}
