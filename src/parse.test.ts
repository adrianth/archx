import { describe, expect, it } from 'vitest'
import { parseArchitecture } from './parse'
import sample from './sample.yaml?raw'

const doc = (body: string) => `schemaVersion: "1.0"\ndocument:\n  id: d\n  name: D\n${body}`

describe('parseArchitecture', () => {
  it('parses the sample without errors', () => {
    const { architecture, diagnostics } = parseArchitecture(sample)
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([])
    expect(Object.keys(architecture!.components)).toContain('customer-service')
    expect(architecture!.components['customer-service'].container).toBe('customer-management')
  })

  it('reports YAML syntax errors with a position and no architecture', () => {
    const { architecture, diagnostics } = parseArchitecture('a: [1, 2')
    expect(architecture).toBeNull()
    expect(diagnostics[0]).toMatchObject({ severity: 'error', line: expect.any(Number) })
  })

  it('rejects an unsupported schema version but still loads entities', () => {
    const { architecture, diagnostics } = parseArchitecture(
      'schemaVersion: "2.0"\ndocument: {id: d, name: D}\ncomponents:\n  - id: a\n',
    )
    expect(diagnostics.some((d) => d.severity === 'error' && /schemaVersion/.test(d.message))).toBe(true)
    expect(architecture!.components.a).toBeDefined()
  })

  it('flags duplicate IDs and cross-type collisions, keeping the first definition', () => {
    const { architecture, diagnostics } = parseArchitecture(
      doc('containers:\n  - id: x\ncomponents:\n  - id: x\n  - id: y\n  - id: y\n    name: Second\n'),
    )
    expect(diagnostics.filter((d) => d.severity === 'error')).toHaveLength(2)
    expect(architecture!.containers.x).toBeDefined()
    expect(architecture!.components.x).toBeUndefined()
    expect(architecture!.components.y.name).toBeUndefined()
  })

  it('warns on unresolved references and errors on wrong-type references', () => {
    const { architecture, diagnostics } = parseArchitecture(
      doc(
        'components:\n  - id: a\n    container: nope\n    sources: [missing]\n  - id: b\n    container: a\n' +
          'connections:\n  - id: c\n    from: a\n    to: ghost\n',
      ),
    )
    const sev = (re: RegExp) => diagnostics.find((d) => re.test(d.message))?.severity
    expect(sev(/container "nope"/)).toBe('warning')
    expect(sev(/source "missing"/)).toBe('warning')
    expect(sev(/container "a" is a component/)).toBe('error')
    expect(sev(/"to" endpoint|to "ghost"/)).toBeDefined()
    expect(architecture!.components.a.container).toBeUndefined()
    expect(architecture!.connections.c.to).toBeUndefined()
  })

  it('treats null endpoints as missing and warns', () => {
    const { diagnostics } = parseArchitecture(doc('connections:\n  - id: c\n    from: null\n'))
    expect(diagnostics.filter((d) => /no "(from|to)" endpoint/.test(d.message))).toHaveLength(2)
  })

  it('warns on invalid ID format without dropping the entity', () => {
    const { architecture, diagnostics } = parseArchitecture(doc('components:\n  - id: Bad_Id\n'))
    expect(diagnostics.some((d) => d.severity === 'warning' && /recommended pattern/.test(d.message))).toBe(true)
    expect(architecture!.components['Bad_Id']).toBeDefined()
  })

  it('warns on retired and unknown connection types, mapping retired ones', () => {
    const { architecture, diagnostics } = parseArchitecture(
      doc(
        'components:\n  - id: a\n  - id: b\nconnections:\n' +
          ['publish-subscribe', 'database-access', 'batch', 'smoke-signal']
            .map((t, i) => `  - id: c${i}\n    from: a\n    to: b\n    type: ${t}\n`)
            .join(''),
      ),
    )
    expect(architecture!.connections.c0.type).toBe('event')
    expect(architecture!.connections.c1.type).toBe('synchronous')
    expect(architecture!.connections.c2.type).toBe('batch')
    expect(diagnostics.filter((d) => /unknown type/.test(d.message)).map((d) => d.entityId)).toEqual([
      'c0',
      'c1',
      'c3',
    ])
  })

  it('preserves unknown types and metadata', () => {
    const { architecture } = parseArchitecture(
      doc('components:\n  - id: a\n    type: hologram\n    metadata: {x: {y: 1}}\n'),
    )
    expect(architecture!.components.a.type).toBe('hologram')
    expect(architecture!.components.a.metadata).toEqual({ x: { y: 1 } })
  })
})
