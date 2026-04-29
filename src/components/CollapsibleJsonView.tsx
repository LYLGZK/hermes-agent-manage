import { useState } from 'react'
import { RightOutlined, DownOutlined } from '@ant-design/icons'

/** 可折叠的 JSON/YAML 树视图组件 */

interface CollapsibleNodeProps {
  label?: string
  value: unknown
  defaultExpanded?: boolean
  depth?: number
}

// 值类型的颜色映射
const VALUE_COLORS: Record<string, string> = {
  string: '#ce9178',
  number: '#b5cea8',
  boolean: '#569cd6',
  null: '#569cd6',
}

function CollapsibleNode({ label, value, defaultExpanded = true, depth = 0 }: CollapsibleNodeProps) {
  const [expanded, setExpanded] = useState(defaultExpanded || depth < 2)

  const isObject = value !== null && typeof value === 'object'
  const isArray = Array.isArray(value)

  // 叶子节点：原始值
  if (!isObject) {
    const valueType = value === null ? 'null' : typeof value
    const color = VALUE_COLORS[valueType] || '#d4d4d4'
    const displayValue = value === null ? 'null' : valueType === 'string' ? `"${value}"` : String(value)
    return (
      <div style={{ paddingLeft: label ? 20 : 0, lineHeight: '1.8', fontSize: 13 }}>
        {label && <span style={{ color: '#9cdcfe' }}>{label}</span>}
        {label && <span style={{ color: '#d4d4d4' }}>{': '}</span>}
        <span style={{ color }}>{displayValue}</span>
      </div>
    )
  }

  // 对象/数组节点
  const entries = isArray
    ? (value as unknown[]).map((v, i) => [String(i), v] as [string, unknown])
    : Object.entries(value as Record<string, unknown>)

  const bracketOpen = isArray ? '[' : '{'
  const bracketClose = isArray ? ']' : '}'
  const count = entries.length

  // 空对象/数组
  if (count === 0) {
    return (
      <div style={{ paddingLeft: label ? 20 : 0, lineHeight: '1.8', fontSize: 13 }}>
        {label && <span style={{ color: '#9cdcfe' }}>{label}</span>}
        {label && <span style={{ color: '#d4d4d4' }}>{': '}</span>}
        <span style={{ color: '#d4d4d4' }}>{bracketOpen}{bracketClose}</span>
      </div>
    )
  }

  return (
    <div style={{ paddingLeft: label ? 20 : 0 }}>
      {/* 折叠头部 */}
      <div
        onClick={() => setExpanded(!expanded)}
        style={{
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          lineHeight: '1.8',
          fontSize: 13,
          userSelect: 'none',
          borderRadius: 3,
          padding: '0 4px',
          transition: 'background 0.15s',
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.06)' }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
      >
        {expanded ? (
          <DownOutlined style={{ fontSize: 10, color: '#858585' }} />
        ) : (
          <RightOutlined style={{ fontSize: 10, color: '#858585' }} />
        )}
        {label && <span style={{ color: '#9cdcfe' }}>{label}</span>}
        {label && <span style={{ color: '#d4d4d4' }}>{': '}</span>}
        <span style={{ color: '#d4d4d4' }}>{bracketOpen}</span>
        {!expanded && (
          <>
            <span style={{ color: '#858585', fontSize: 12 }}>
              {count} {isArray ? 'items' : 'keys'}
            </span>
            <span style={{ color: '#d4d4d4' }}>{bracketClose}</span>
          </>
        )}
      </div>

      {/* 子节点 */}
      {expanded && (
        <>
          <div>
            {entries.map(([key, val]) => (
              <CollapsibleNode
                key={key}
                label={isArray ? undefined : key}
                value={val}
                defaultExpanded={depth < 1}
                depth={depth + 1}
              />
            ))}
          </div>
          <div style={{ paddingLeft: 20, lineHeight: '1.8', fontSize: 13 }}>
            <span style={{ color: '#d4d4d4' }}>{bracketClose}</span>
          </div>
        </>
      )}
    </div>
  )
}

interface CollapsibleJsonViewProps {
  /** 已解析的 JSON 对象 */
  data: unknown
  /** 根节点默认展开深度 */
  defaultExpandDepth?: number
}

export default function CollapsibleJsonView({ data }: CollapsibleJsonViewProps) {
  return (
    <div
      style={{
        background: '#1e1e1e',
        borderRadius: 8,
        padding: '12px 16px',
        maxHeight: '60vh',
        overflow: 'auto',
        fontFamily: '"Fira Code", "Consolas", "Monaco", monospace',
      }}
    >
      <CollapsibleNode value={data} defaultExpanded={true} depth={0} />
    </div>
  )
}
