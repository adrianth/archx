import ELK from 'elkjs/lib/elk.bundled.js'
import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api'
import type { GEdge, GNode } from './graph'

export type LayoutKind = 'layered-down' | 'layered-right' | 'force' | 'stress' | 'radial'

export const LAYOUTS: { id: LayoutKind; label: string }[] = [
  { id: 'stress', label: 'Stress' },
  { id: 'layered-down', label: 'Layered ↓' },
  { id: 'layered-right', label: 'Layered →' },
  { id: 'force', label: 'Force' },
  { id: 'radial', label: 'Radial' },
]

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export const COMPONENT_SIZE = { width: 196, height: 64 }
export const COLLAPSED_SIZE = { width: 228, height: 72 }
export const EMPTY_CONTAINER_SIZE = { width: 220, height: 96 }
export const CONTAINER_PADDING = { top: 48, left: 20, bottom: 20, right: 20 }

// Long titles wrap onto a second line inside the header, so reserve room for it.
export function containerTopPadding(label = ''): number {
  return label.length > 20 ? CONTAINER_PADDING.top + 24 : CONTAINER_PADDING.top
}

const elk = new ELK()

// Containers are always arranged with the layered algorithm so their contents stay compact;
// the selected algorithm only places the top-level nodes.
const INNER_OPTIONS = optionsFor('layered-down')

function optionsFor(kind: LayoutKind): Record<string, string> {
  switch (kind) {
    case 'layered-down':
    case 'layered-right':
      return {
        'elk.algorithm': 'layered',
        'elk.direction': kind === 'layered-down' ? 'DOWN' : 'RIGHT',
        'elk.spacing.nodeNode': '40',
        'elk.layered.spacing.nodeNodeBetweenLayers': '80',
        'elk.layered.spacing.edgeNodeBetweenLayers': '30',
        'elk.spacing.componentComponent': '50',
      }
    case 'force':
      return { 'elk.algorithm': 'force', 'elk.spacing.nodeNode': '120', 'elk.force.iterations': '600', 'elk.force.repulsion': '12' }
    case 'stress':
      return { 'elk.algorithm': 'stress', 'elk.stress.desiredEdgeLength': '300', 'elk.spacing.nodeNode': '80' }
    case 'radial':
      return { 'elk.algorithm': 'radial', 'elk.spacing.nodeNode': '60', 'elk.radial.radius': '240' }
  }
}

function buildElkGraph(nodes: GNode[], edges: GEdge[], kind: LayoutKind): ElkNode {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const childrenOf = new Map<string | undefined, GNode[]>()
  for (const n of nodes) {
    const list = childrenOf.get(n.parentId) ?? []
    list.push(n)
    childrenOf.set(n.parentId, list)
  }
  const opts = optionsFor(kind)
  const layered = kind === 'layered-down' || kind === 'layered-right'

  const build = (n: GNode): ElkNode => {
    const kids = childrenOf.get(n.id)
    if (n.kind === 'container' && !n.collapsed) {
      return {
        id: n.id,
        layoutOptions: {
          ...(layered ? opts : INNER_OPTIONS),
          'elk.padding': `[top=${containerTopPadding(n.label)},left=${CONTAINER_PADDING.left},bottom=${CONTAINER_PADDING.bottom},right=${CONTAINER_PADDING.right}]`,
        },
        children: kids?.map(build) ?? [],
        edges: [],
        ...(kids?.length ? {} : EMPTY_CONTAINER_SIZE),
      }
    }
    return { id: n.id, ...(n.kind === 'container' ? COLLAPSED_SIZE : COMPONENT_SIZE) }
  }

  const root: ElkNode = {
    id: '__root__',
    layoutOptions: layered ? { ...opts, 'elk.hierarchyHandling': 'INCLUDE_CHILDREN' } : opts,
    children: (childrenOf.get(undefined) ?? []).map(build),
    edges: [],
  }
  const index = new Map<string, ElkNode>([[root.id, root]])
  const register = (n: ElkNode) => {
    index.set(n.id, n)
    n.children?.forEach(register)
  }
  root.children!.forEach(register)

  const chain = (id: string): string[] => {
    const out = [id]
    for (let p = byId.get(id)?.parentId; p; p = byId.get(p)?.parentId) out.push(p)
    out.push(root.id)
    return out
  }

  // Layered layout handles edges across the hierarchy natively. For the other algorithms each
  // edge goes in the lowest common ancestor, attached to the sibling subtrees holding its endpoints.
  const seen = new Set<string>()
  edges.forEach((e, i) => {
    const sc = chain(e.source)
    const tc = chain(e.target)
    if (sc.includes(e.target) || tc.includes(e.source)) return
    const lca = layered ? root.id : sc.find((id) => tc.includes(id))!
    const s = layered ? e.source : sc[sc.indexOf(lca) - 1]
    const t = layered ? e.target : tc[tc.indexOf(lca) - 1]
    const key = `${lca}|${s}|${t}`
    if (seen.has(key)) return
    seen.add(key)
    const edge: ElkExtendedEdge = { id: `e:${i}`, sources: [s], targets: [t] }
    index.get(lca)!.edges!.push(edge)
  })
  return root
}

export async function computeLayout(
  nodes: GNode[],
  edges: GEdge[],
  kind: LayoutKind,
): Promise<Map<string, Box>> {
  let result: ElkNode
  try {
    result = await elk.layout(buildElkGraph(nodes, edges, kind))
  } catch (err) {
    if (kind === 'layered-down') throw err
    console.warn(`Layout "${kind}" failed, falling back to layered.`, err)
    result = await elk.layout(buildElkGraph(nodes, edges, 'layered-down'))
  }
  if (kind !== 'layered-down' && kind !== 'layered-right') separateOverlaps(result.children ?? [])
  const boxes = new Map<string, Box>()
  const walk = (n: ElkNode) => {
    for (const c of n.children ?? []) {
      boxes.set(c.id, { x: c.x ?? 0, y: c.y ?? 0, width: c.width ?? 0, height: c.height ?? 0 })
      walk(c)
    }
  }
  walk(result)
  return boxes
}

/** Pushes overlapping top-level nodes apart; ELK's force, stress and radial ignore node sizes. */
function separateOverlaps(nodes: ElkNode[], gap = 40) {
  for (let pass = 0; pass < 300; pass++) {
    let moved = false
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]
        const b = nodes[j]
        const ax = a.x ?? 0
        const ay = a.y ?? 0
        const bx = b.x ?? 0
        const by = b.y ?? 0
        const overlapX = Math.min(ax + (a.width ?? 0), bx + (b.width ?? 0)) - Math.max(ax, bx) + gap
        const overlapY = Math.min(ay + (a.height ?? 0), by + (b.height ?? 0)) - Math.max(ay, by) + gap
        if (overlapX <= 0 || overlapY <= 0) continue
        moved = true
        if (overlapX < overlapY) {
          const dir = ax + (a.width ?? 0) / 2 <= bx + (b.width ?? 0) / 2 ? 1 : -1
          a.x = ax - (dir * overlapX) / 2
          b.x = bx + (dir * overlapX) / 2
        } else {
          const dir = ay + (a.height ?? 0) / 2 <= by + (b.height ?? 0) / 2 ? 1 : -1
          a.y = ay - (dir * overlapY) / 2
          b.y = by + (dir * overlapY) / 2
        }
      }
    }
    if (!moved) return
  }
}
