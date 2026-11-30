import { useEffect, useState } from 'react'
import type { Artifact } from '../model'

let mermaidReady: Promise<typeof import('mermaid').default> | null = null
let counter = 0

function loadMermaid() {
  mermaidReady ??= import('mermaid').then((m) => {
    m.default.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'default',
    })
    return m.default
  })
  return mermaidReady
}

function MermaidView({ source }: { source: string }) {
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setSvg(null)
    setError(null)
    loadMermaid()
      .then((mermaid) => mermaid.render(`mermaid-${++counter}`, source))
      .then((r) => !cancelled && setSvg(r.svg))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
    }
  }, [source])

  if (error) {
    return (
      <>
        <div className="note warn">Could not render diagram: {error.split('\n')[0]}</div>
        <pre className="code">{source}</pre>
      </>
    )
  }
  if (!svg) return <div className="note">Rendering…</div>
  return <div className="mermaid-view" dangerouslySetInnerHTML={{ __html: svg }} />
}

export const isHttpUri = (uri: string) => /^https?:\/\//i.test(uri)

export function UriLine({ uri }: { uri: string }) {
  const [copied, setCopied] = useState(false)
  if (isHttpUri(uri)) {
    return (
      <a href={uri} target="_blank" rel="noopener noreferrer" className="uri">
        {uri}
      </a>
    )
  }
  return (
    <div className="uri-local">
      <code>{uri}</code>
      <button
        onClick={() => {
          void navigator.clipboard?.writeText(uri).then(() => {
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
          })
        }}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
      <div className="note">Relative path — cannot be opened from the browser.</div>
    </div>
  )
}

export function ArtifactViewer({ artifact }: { artifact: Artifact }) {
  const isMermaid = artifact.type === 'mermaid' || artifact.format === 'mermaid'
  return (
    <div className="artifact-body">
      {artifact.description && <p>{artifact.description}</p>}
      {artifact.uri && <UriLine uri={artifact.uri} />}
      {artifact.content !== undefined ? (
        <>
          {artifact.uri && <div className="note">Embedded snapshot; may differ from the linked original.</div>}
          {isMermaid ? <MermaidView source={artifact.content} /> : <pre className="code">{artifact.content}</pre>}
        </>
      ) : (
        <div className="note">Content not loaded.</div>
      )}
    </div>
  )
}
