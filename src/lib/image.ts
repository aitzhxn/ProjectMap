/** Сторона итогового фото в пикселях: достаточно для плитки, файл при этом остаётся лёгким. */
export const COVER_SIZE = 320
const MAX_FILE_BYTES = 15 * 1024 * 1024

/** Возвращает текст ошибки или null, если файл можно открыть как фото. */
export function checkImageFile(file: File): string | null {
  if (!file.type.startsWith('image/')) return 'Нужен файл изображения'
  if (file.size > MAX_FILE_BYTES) return 'Файл больше 15 МБ'
  return null
}

export type LoadedImage = { img: HTMLImageElement; url: string }

/** Открывает картинку из файла. url нужно освободить через URL.revokeObjectURL, когда она больше не нужна. */
export function loadImage(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({ img, url })
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Не удалось открыть изображение'))
    }
    img.src = url
  })
}

/** Положение картинки относительно квадратного кадра: масштаб (CSS-пиксели кадра на пиксель картинки) и смещение левого верхнего угла. */
export type CropView = { scale: number; x: number; y: number }

/**
 * Вырезает то, что видно в кадре `frame`×`frame` px, и возвращает JPEG-фото COVER_SIZE×COVER_SIZE.
 * Сжатие нужно, чтобы фото не раздувало хранилище браузера.
 */
export function cropCover(img: HTMLImageElement, view: CropView, frame: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = COVER_SIZE
  canvas.height = COVER_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Браузер не смог обработать изображение')
  // Белая подложка: прозрачные PNG в JPEG иначе станут чёрными.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, COVER_SIZE, COVER_SIZE)
  const sx = -view.x / view.scale
  const sy = -view.y / view.scale
  const side = frame / view.scale
  context.drawImage(img, sx, sy, side, side, 0, 0, COVER_SIZE, COVER_SIZE)
  return canvas.toDataURL('image/jpeg', 0.86)
}
