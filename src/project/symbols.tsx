import type { NodeKind } from '../types'

/** Форма символа блок-схемы (ГОСТ 19.701-90), которой изображается тип узла. */
type SymbolShape = 'terminator' | 'process' | 'data' | 'decision' | 'predefined' | 'preparation' | 'connector' | 'comment' | 'milestone'

type SymbolInfo = {
  /** Название символа по ГОСТ — объясняет, что значит узел на карте. */
  symbol: string
  /** Зачем этот узел в проекте. */
  hint: string
  shape: SymbolShape
}

export const SYMBOLS: Record<NodeKind, SymbolInfo> = {
  start: { symbol: 'Терминатор', hint: 'Начало проекта', shape: 'terminator' },
  end: { symbol: 'Терминатор', hint: 'Завершение проекта', shape: 'terminator' },
  terminator: { symbol: 'Терминатор', hint: 'Вход или выход: конец ветки, отмена, передача наружу', shape: 'terminator' },
  project: { symbol: 'Процесс', hint: 'Проект целиком и его прогресс', shape: 'process' },
  status: { symbol: 'Процесс', hint: 'Текущее состояние проекта', shape: 'process' },
  stage: { symbol: 'Процесс', hint: 'Этап работ: сроки, ответственный, задачи', shape: 'process' },
  subprocess: { symbol: 'Предопределённый процесс', hint: 'Подпроцесс или модуль, который ведётся отдельно', shape: 'predefined' },
  data: { symbol: 'Данные', hint: 'Входные или выходные данные: документ, счёт, выгрузка', shape: 'data' },
  decision: { symbol: 'Решение', hint: 'Проверка условия: выходы «Да» и «Нет»', shape: 'decision' },
  preparation: { symbol: 'Подготовка', hint: 'Подготовка или повторяющийся цикл работ', shape: 'preparation' },
  connector: { symbol: 'Соединитель', hint: 'Переход к другой части карты по метке', shape: 'connector' },
  comment: { symbol: 'Комментарий', hint: 'Пояснение к узлу, связывается пунктиром', shape: 'comment' },
  checkpoint: { symbol: 'Веха', hint: 'Дедлайн или контрольная точка', shape: 'milestone' },
}

/** Что можно добавить на карту из меню «Символы» — в порядке таблицы ГОСТ. */
export const ADDABLE_KINDS: NodeKind[] = ['terminator', 'stage', 'data', 'decision', 'subprocess', 'preparation', 'connector', 'comment', 'checkpoint']

/** Маленькая иконка символа для меню и легенды. */
export function SymbolIcon({ kind, size = 'md' }: { kind: NodeKind; size?: 'sm' | 'md' }) {
  const width = size === 'sm' ? 30 : 40
  const height = size === 'sm' ? 20 : 26
  const s = 1.2
  const w = width
  const h = height
  const shape = SYMBOLS[kind].shape
  const common = { className: 'symbol-path', vectorEffect: 'non-scaling-stroke' as const }

  let body
  switch (shape) {
    case 'terminator':
      body = <rect {...common} x={s} y={h * 0.15} width={w - s * 2} height={h * 0.7} rx={h * 0.35} />
      break
    case 'process':
      body = <rect {...common} x={s} y={h * 0.12} width={w - s * 2} height={h * 0.76} rx={1.5} />
      break
    case 'data':
      body = <polygon {...common} points={`${w * 0.2},${h * 0.12} ${w - s},${h * 0.12} ${w * 0.8},${h * 0.88} ${s},${h * 0.88}`} />
      break
    case 'decision':
      body = <polygon {...common} points={`${w / 2},${s} ${w * 0.85},${h / 2} ${w / 2},${h - s} ${w * 0.15},${h / 2}`} />
      break
    case 'predefined':
      body = (
        <g>
          <rect {...common} x={s} y={h * 0.12} width={w - s * 2} height={h * 0.76} rx={1.5} />
          <line {...common} x1={w * 0.14} y1={h * 0.12} x2={w * 0.14} y2={h * 0.88} />
          <line {...common} x1={w * 0.86} y1={h * 0.12} x2={w * 0.86} y2={h * 0.88} />
        </g>
      )
      break
    case 'preparation':
      body = <polygon {...common} points={`${w * 0.18},${h * 0.12} ${w * 0.82},${h * 0.12} ${w - s},${h / 2} ${w * 0.82},${h * 0.88} ${w * 0.18},${h * 0.88} ${s},${h / 2}`} />
      break
    case 'connector':
      body = <circle {...common} cx={w / 2} cy={h / 2} r={h / 2 - s} />
      break
    case 'comment':
      body = (
        <g>
          <line {...common} className="symbol-path is-dashed" x1={w * 0.1} y1={h / 2} x2={w * 0.38} y2={h / 2} />
          <path {...common} className="symbol-path is-open" d={`M ${w * 0.62} ${h * 0.1} L ${w * 0.42} ${h * 0.1} L ${w * 0.42} ${h * 0.9} L ${w * 0.62} ${h * 0.9}`} />
        </g>
      )
      break
    case 'milestone':
      body = <polygon {...common} points={`${w / 2},${h * 0.08} ${w * 0.66},${h / 2} ${w / 2},${h * 0.92} ${w * 0.34},${h / 2}`} />
      break
  }

  return (
    <svg className={`symbol-icon shape-${shape}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {body}
    </svg>
  )
}
