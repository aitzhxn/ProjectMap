import { BaseEdge, EdgeLabelRenderer, Position, getSmoothStepPath, type EdgeProps } from '@xyflow/react'

/** Насколько подпись отстоит от точки выхода — чтобы «Да»/«Нет» стояли у начала ветки, а не на изгибе. */
const FLAG_OFFSET = 26
const SHIFT: Record<Position, [number, number]> = {
  [Position.Right]: [FLAG_OFFSET, 0],
  [Position.Left]: [-FLAG_OFFSET, 0],
  [Position.Bottom]: [0, FLAG_OFFSET - 6],
  [Position.Top]: [0, -(FLAG_OFFSET - 6)],
}

/** Ступенчатая связь блок-схемы с подписью-плашкой у начала. */
export function FlowEdge({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, label, markerEnd, style, selected, interactionWidth }: EdgeProps) {
  const [path] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 12, offset: 22 })
  const [dx, dy] = SHIFT[sourcePosition]

  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} style={style} interactionWidth={interactionWidth} />
      {label ? (
        <EdgeLabelRenderer>
          <div
            className={`edge-flag ${selected ? 'is-selected' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${sourceX + dx}px, ${sourceY + dy}px)` }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}
