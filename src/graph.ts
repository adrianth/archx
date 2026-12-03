import { displayName, type Architecture, type Flow, type Interaction, type Style } from './model'
import { hasEndpoints } from './parse'

export interface GNode {
  id: string
  kind: 'component' | 'container'
  parentId?: string
  collapsed?: boolean
  memberCount?: number
  label?: string
}

export interface GEdge {
  id: string
  source: string
  target: string
  connectionIds: string[]
  label?: string
  interaction?: Interaction
  style?: Style
  hasReverse?: boolean
}

export interface Graph {
  nodes: GNode[]
  edges: GEdge[]
}

export const bundleId = (source: string, target: string) => `bundle:${source}>${target}`

/** Projects the architecture onto what is visible given the collapsed containers. */
export function projectGraph(arch: Architecture, collapsed: ReadonlySet<string>): Graph {
  const memberCounts = new Map<string, number>()
  for (const c of Object.values(arch.components)) {
    if (c.container) memberCounts.set(c.container, (memberCounts.get(c.container) ?? 0) + 1)
  }
  const isCollapsed = (id: string) => collapsed.has(id) && (memberCounts.get(id) ?? 0) > 0

  const nodes: GNode[] = []
  for (const c of Object.values(arch.containers)) {
    nodes.push({
      id: c.id,
      kind: 'container',
      label: displayName(c),
      collapsed: isCollapsed(c.id),
      memberCount: memberCounts.get(c.id) ?? 0,
    })
  }
  for (const c of Object.values(arch.components)) {
    if (c.container && isCollapsed(c.container)) continue
    nodes.push({ id: c.id, kind: 'component', parentId: c.container })
  }

  const visibleOf = (id: string): string => {
    const comp = arch.components[id]
    return comp?.container && isCollapsed(comp.container) ? comp.container : id
  }

  const groups = new Map<string, { source: string; target: string; ids: string[] }>()
  for (const conn of Object.values(arch.connections)) {
    if (!hasEndpoints(conn) || conn.from === conn.to) continue
    const source = visibleOf(conn.from)
    const target = visibleOf(conn.to)
    if (source === target) continue
    const key = `${source}\u0000${target}`
    const group = groups.get(key) ?? { source, target, ids: [] }
    group.ids.push(conn.id)
    groups.set(key, group)
  }

  const edges: GEdge[] = []
  for (const g of groups.values()) {
    const conns = g.ids.map((id) => arch.connections[id])
    const single = conns.length === 1
    edges.push({
      id: single ? conns[0].id : bundleId(g.source, g.target),
      source: g.source,
      target: g.target,
      connectionIds: g.ids,
      label: single ? conns[0].name || conns[0].protocol : `${conns.length} connections`,
      interaction: sharedValue(conns.map((c) => c.interaction)),
      style: sharedValue(conns.map((c) => c.style)),
      hasReverse: groups.has(`${g.target}\u0000${g.source}`),
    })
  }
  return { nodes, edges }
}

/** The value all items share, or undefined when they differ. */
const sharedValue = <T>(values: (T | undefined)[]): T | undefined => {
  const distinct = new Set(values)
  return distinct.size === 1 ? values[0] : undefined
}

/** Ids of containers that have at least one member. */
export function collapsibleContainers(arch: Architecture): string[] {
  const ids = new Set<string>()
  for (const c of Object.values(arch.components)) if (c.container) ids.add(c.container)
  return [...ids]
}

/** Keeps only the connections of the flow, the components or containers they touch, and the containers holding those components. */
export function filterByFlow(arch: Architecture, flow: Flow): Architecture {
  const connections: Architecture['connections'] = Object.create(null)
  const used = new Set<string>()
  for (const step of flow.steps) {
    const conn = arch.connections[step.connection]
    if (!conn || !hasEndpoints(conn)) continue
    connections[conn.id] = conn
    used.add(conn.from)
    used.add(conn.to)
  }
  const components: Architecture['components'] = Object.create(null)
  const containers: Architecture['containers'] = Object.create(null)
  for (const c of Object.values(arch.components)) {
    if (used.has(c.id)) components[c.id] = c
  }
  for (const c of Object.values(arch.containers)) {
    if (used.has(c.id) || Object.values(components).some((m) => m.container === c.id)) containers[c.id] = c
  }
  return { ...arch, connections, components, containers }
}
