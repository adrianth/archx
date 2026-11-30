import type { ReactNode } from 'react'
import type { Architecture, Described } from '../model'
import { displayName, kindOf } from '../model'
import type { Selection } from '../context'
import { ArtifactViewer, UriLine } from './ArtifactViewer'
import { TYPE_ICONS } from './nodes'

interface Props {
  arch: Architecture
  selection: Selection
  onNavigate: (id: string) => void
  onClose: () => void
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <div className="field-label">{label}</div>
      <div className="field-value">{children}</div>
    </div>
  )
}

function Chips({ items }: { items: string[] }) {
  return (
    <div className="chips">
      {items.map((t) => (
        <span key={t} className="chip">
          {t}
        </span>
      ))}
    </div>
  )
}

export function Sidebar({ arch, selection, onNavigate, onClose }: Props) {
  const nameOf = (id: string) =>
    displayName(arch.components[id] ?? arch.containers[id] ?? arch.connections[id] ?? { id })

  const link = (id: string) => (
    <button key={id} className="entity-link" onClick={() => onNavigate(id)}>
      <span className={`kind kind-${kindOf(arch, id) ?? 'unknown'}`}>{kindOf(arch, id) ?? '?'}</span>
      {nameOf(id)}
    </button>
  )

  const connectionRow = (id: string) => {
    const c = arch.connections[id]
    return (
      <button key={id} className="entity-link" onClick={() => onNavigate(id)}>
        <span className="kind kind-connection">conn</span>
        {c.name || `${nameOf(c.from!)} → ${nameOf(c.to!)}`}
        {c.protocol && <span className="muted"> · {c.protocol}</span>}
      </button>
    )
  }

  const references = (e: Described) => (
    <>
      {e.sources.length > 0 && (
        <section>
          <h3>Sources</h3>
          {e.sources.map((id) => {
            const s = arch.sources[id]
            return (
              <div key={id} className="ref">
                <div className="ref-title">
                  {displayName(s)} {s.type && <span className="chip">{s.type}</span>}
                </div>
                {s.description && <div className="muted">{s.description}</div>}
                {s.uri ? <UriLine uri={s.uri} /> : <div className="note">No location provided.</div>}
              </div>
            )
          })}
        </section>
      )}
      {e.artifacts.length > 0 && (
        <section>
          <h3>Artifacts</h3>
          {e.artifacts.map((id) => {
            const a = arch.artifacts[id]
            return (
              <details key={id} className="artifact">
                <summary>
                  {displayName(a)} {a.type && <span className="chip">{a.type}</span>}
                </summary>
                <ArtifactViewer artifact={a} />
              </details>
            )
          })}
        </section>
      )}
    </>
  )

  const metadata = (e: Described) =>
    e.metadata && Object.keys(e.metadata).length > 0 ? (
      <section>
        <h3>Metadata</h3>
        <pre className="code">{JSON.stringify(e.metadata, null, 2)}</pre>
      </section>
    ) : null

  const common = (e: Described) => (
    <>
      {e.description && <p className="description">{e.description}</p>}
      {e.tags.length > 0 && (
        <Field label="Tags">
          <Chips items={e.tags} />
        </Field>
      )}
    </>
  )

  let title = ''
  let subtitle: string | undefined
  let body: ReactNode = null

  if (selection.type === 'bundle') {
    title = `${selection.connectionIds.length} connections`
    subtitle = `${nameOf(selection.source)} → ${nameOf(selection.target)}`
    body = <section>{selection.connectionIds.map(connectionRow)}</section>
  } else if (arch.components[selection.id]) {
    const c = arch.components[selection.id]
    title = displayName(c)
    subtitle = c.type ? `${TYPE_ICONS[c.type] ?? '◇'} ${c.type}` : 'component'
    const outgoing = Object.values(arch.connections).filter((x) => x.from === c.id)
    const incoming = Object.values(arch.connections).filter((x) => x.to === c.id)
    body = (
      <>
        {common(c)}
        {c.container && <Field label="Container">{link(c.container)}</Field>}
        {c.technology.length > 0 && (
          <Field label="Technology">
            <Chips items={c.technology} />
          </Field>
        )}
        {outgoing.length > 0 && (
          <section>
            <h3>Outgoing connections</h3>
            {outgoing.map((x) => connectionRow(x.id))}
          </section>
        )}
        {incoming.length > 0 && (
          <section>
            <h3>Incoming connections</h3>
            {incoming.map((x) => connectionRow(x.id))}
          </section>
        )}
        {references(c)}
        {metadata(c)}
      </>
    )
  } else if (arch.containers[selection.id]) {
    const c = arch.containers[selection.id]
    title = displayName(c)
    subtitle = 'container'
    const members = Object.values(arch.components).filter((x) => x.container === c.id)
    const outgoing = Object.values(arch.connections).filter((x) => x.from === c.id)
    const incoming = Object.values(arch.connections).filter((x) => x.to === c.id)
    body = (
      <>
        {common(c)}
        <section>
          <h3>Components ({members.length})</h3>
          {members.length === 0 && <div className="note">No components belong to this container.</div>}
          {members.map((m) => link(m.id))}
        </section>
        {outgoing.length > 0 && (
          <section>
            <h3>Outgoing connections</h3>
            {outgoing.map((x) => connectionRow(x.id))}
          </section>
        )}
        {incoming.length > 0 && (
          <section>
            <h3>Incoming connections</h3>
            {incoming.map((x) => connectionRow(x.id))}
          </section>
        )}
        {references(c)}
        {metadata(c)}
      </>
    )
  } else if (arch.connections[selection.id]) {
    const c = arch.connections[selection.id]
    title = displayName(c)
    subtitle = 'connection'
    body = (
      <>
        {common(c)}
        <Field label="From">{c.from ? link(c.from) : <span className="muted">not set</span>}</Field>
        <Field label="To">{c.to ? link(c.to) : <span className="muted">not set</span>}</Field>
        {c.type && <Field label="Type">{c.type}</Field>}
        {c.protocol && <Field label="Protocol">{c.protocol}</Field>}
        {references(c)}
        {metadata(c)}
      </>
    )
  } else {
    title = selection.id
    body = <div className="note">This entity no longer exists.</div>
  }

  return (
    <aside className="sidebar">
      <header>
        <div>
          <h2>{title}</h2>
          {subtitle && <div className="muted">{subtitle}</div>}
          {selection.type === 'entity' && <code className="id">{selection.id}</code>}
        </div>
        <button className="close" onClick={onClose} title="Close">
          ✕
        </button>
      </header>
      <div className="sidebar-body">{body}</div>
    </aside>
  )
}
