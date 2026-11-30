import {
  BaseEdge,
  EdgeLabelRenderer,
  getStraightPath,
  useInternalNode,
  type Edge,
  type EdgeProps,
  type InternalNode,
} from '@xyflow/react'
import { useActions } from '../context'

export interface FloatingEdgeData extends Record<string, unknown> {
  label?: string
  type?: string
  connectionIds: string[]
  hasReverse?: boolean
  bundled?: boolean
}

interface Rect {
  cx: number
  cy: number
  hw: number
  hh: number
}

function rectOf(n: InternalNode): Rect {
  const w = n.measured.width ?? n.width ?? 0
  const h = n.measured.height ?? n.height ?? 0
  return { cx: n.internals.positionAbsolute.x + w / 2, cy: n.internals.positionAbsolute.y + h / 2, hw: w / 2, hh: h / 2 }
}

/** Point on the rectangle's border along the line from its centre towards (tx, ty). */
function borderPoint(r: Rect, tx: number, ty: number): [number, number] {
  const dx = tx - r.cx
  const dy = ty - r.cy
  if (dx === 0 && dy === 0) return [r.cx, r.cy]
  const scale = Math.min(dx === 0 ? Infinity : r.hw / Math.abs(dx), dy === 0 ? Infinity : r.hh / Math.abs(dy))
  return [r.cx + dx * scale, r.cy + dy * scale]
}

export const edgeDash = (type?: string): string | undefined => {
  if (type === 'asynchronous' || type === 'event' || type === 'publish-subscribe') return '7 5'
  if (type === 'database-access') return '2 4'
  return undefined
}

export function FloatingEdge({ id, source, target, data, selected, markerEnd }: EdgeProps<Edge<FloatingEdgeData>>) {
  const s = useInternalNode(source)
  const t = useInternalNode(target)
  const { selectEdge } = useActions()
  if (!s || !t || !data) return null

  const sr = rectOf(s)
  const tr = rectOf(t)
  let [sx, sy] = borderPoint(sr, tr.cx, tr.cy)
  let [tx, ty] = borderPoint(tr, sr.cx, sr.cy)

  // Offset opposite-direction edges so they do not overlap.
  if (data.hasReverse) {
    const len = Math.hypot(tx - sx, ty - sy) || 1
    const off = source < target ? 7 : -7
    const ox = (-(ty - sy) / len) * off
    const oy = ((tx - sx) / len) * off
    sx += ox
    sy += oy
    tx += ox
    ty += oy
  }

  const [path, lx, ly] = getStraightPath({ sourceX: sx, sourceY: sy, targetX: tx, targetY: ty })
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={16}
        className={selected ? 'edge-selected' : undefined}
        style={{
          strokeDasharray: edgeDash(data.type),
          strokeWidth: data.bundled ? 2.5 : 1.6,
        }}
      />
      {data.label && (
        <EdgeLabelRenderer>
          <div
            className={`edge-label nodrag nopan${selected ? ' selected' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)` }}
            onClick={() => selectEdge(id, data.connectionIds, source, target)}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
