export type EntityKind = 'container' | 'component' | 'connection' | 'source' | 'artifact'

export interface Described {
  id: string
  name?: string
  description?: string
  sources: string[]
  artifacts: string[]
  metadata?: Record<string, unknown>
}

export interface Container extends Described {}

export interface Component extends Described {
  type?: string
  container?: string
  technology: string[]
  owner?: string
  repoUrl: string[]
}

export interface Connection extends Described {
  from?: string
  to?: string
  type?: string
  protocol?: string
}

export interface Source {
  id: string
  type?: string
  title?: string
  uri?: string
  description?: string
  metadata?: Record<string, unknown>
}

export interface Artifact {
  id: string
  type?: string
  format?: string
  title?: string
  uri?: string
  content?: string
  description?: string
  metadata?: Record<string, unknown>
}

export interface DocumentMeta {
  id: string
  name: string
  description?: string
  version?: string
}

export interface Architecture {
  document?: DocumentMeta
  containers: Record<string, Container>
  components: Record<string, Component>
  connections: Record<string, Connection>
  sources: Record<string, Source>
  artifacts: Record<string, Artifact>
}

export type Severity = 'error' | 'warning' | 'info'

export interface Diagnostic {
  severity: Severity
  message: string
  entityId?: string
  line?: number
  column?: number
}

export function kindOf(arch: Architecture, id: string): EntityKind | undefined {
  if (id in arch.containers) return 'container'
  if (id in arch.components) return 'component'
  if (id in arch.connections) return 'connection'
  if (id in arch.sources) return 'source'
  if (id in arch.artifacts) return 'artifact'
  return undefined
}

export function displayName(e: { id: string; name?: string; title?: string }): string {
  return e.name || e.title || e.id
}
