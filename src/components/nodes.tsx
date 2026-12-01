import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { useActions } from '../context'
import { KNOWN_TYPES, TypeIcon,   UiIcon } from '../icons'

export interface ComponentData extends Record<string, unknown> {
  label: string
  type?: string
  technology?: string
  incomplete?: boolean
}

export interface ContainerData extends Record<string, unknown> {
  label: string
  collapsed: boolean
  memberCount: number
}

export const typeClass = (type?: string) =>
  type && KNOWN_TYPES.includes(type) ? `t-${type}` : 't-other'

const hiddenHandle = { opacity: 0, pointerEvents: 'none' as const }

function Handles() {
  return (
    <>
      <Handle type="target" position={Position.Top} style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Bottom} style={hiddenHandle} isConnectable={false} />
    </>
  )
}

export function ComponentNode({ data, selected }: NodeProps<Node<ComponentData>>) {
  return (
    <div className={`node component ${typeClass(data.type)}${selected ? ' selected' : ''}`}>
      <Handles />
      <span className="node-icon">
        <TypeIcon type={data.type} />
      </span>
      <div className="node-text">
        <div className="node-title" title={data.label}>
          {data.label}
        </div>
        <div className="node-sub">{[data.type, data.technology].filter(Boolean).join(' · ') || ' '}</div>
      </div>
    </div>
  )
}

export function ContainerNode({ id, data, selected }: NodeProps<Node<ContainerData>>) {
  const { toggleContainer } = useActions()
  return (
    <div className={`node container${data.collapsed ? ' collapsed' : ''}${selected ? ' selected' : ''}`}>
      <Handles />
      <div className="container-header">
        {data.memberCount > 0 && (
          <button
            className="chevron nodrag nopan"
            title={data.collapsed ? 'Expand' : 'Collapse'}
            onClick={(e) => {
              e.stopPropagation()
              toggleContainer(id)
            }}
          >
            <UiIcon name={data.collapsed ? 'chevron-right' : 'chevron-down'} />
          </button>
        )}
        <span className="node-title" title={data.label}>
          {data.label}
        </span>
        <span className="badge">{data.memberCount}</span>
      </div>
    </div>
  )
}
