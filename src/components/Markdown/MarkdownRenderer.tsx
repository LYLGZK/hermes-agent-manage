import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Button, Card, Tag, Space, Tooltip, message, Typography } from 'antd'
import { CheckOutlined, CopyOutlined, DownOutlined, UpOutlined, FormatPainterOutlined, CompressOutlined } from '@ant-design/icons'
import 'highlight.js/styles/github-dark.css'
import type { Components } from 'react-markdown'

const { Text } = Typography

interface MarkdownRendererProps {
  content: string
}

// 自定义代码块样式
const customStyle = {
  ...oneDark,
  'pre[class*="language-"]': {
    ...oneDark['pre[class*="language-"]'],
    background: '#1e1e1e',
    margin: 0,
    borderRadius: 0,
  },
  'code[class*="language-"]': {
    ...oneDark['code[class*="language-"]'],
    background: '#1e1e1e',
    fontFamily: '"Fira Code", "Consolas", "Monaco", monospace',
    fontSize: '14px',
  },
}

// 处理高亮语法 ==text==
const processHighlighting = (content: string): string => {
  // 将 ==text== 转换为 <mark>text</mark>
  return content.replace(/==([^=]+)==/g, '<mark class="markdown-highlight">$1</mark>')
}

// 格式化 JSON
const formatJson = (code: string): string => {
  try {
    const parsed = JSON.parse(code)
    return JSON.stringify(parsed, null, 2)
  } catch {
    return code
  }
}

// 压缩 JSON
const minifyJson = (code: string): string => {
  try {
    const parsed = JSON.parse(code)
    return JSON.stringify(parsed)
  } catch {
    return code
  }
}

// 检查是否是有效的 JSON
const isValidJson = (code: string): boolean => {
  try {
    JSON.parse(code)
    return true
  } catch {
    return false
  }
}

export default function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const [copied, setCopied] = React.useState<string | null>(null)
  const [expandedBlocks, setExpandedBlocks] = React.useState<Set<string>>(new Set())
  const [formattedBlocks, setFormattedBlocks] = React.useState<Set<string>>(new Set())

  const processedContent = processHighlighting(content)

  const handleCopy = async (code: string, blockId: string) => {
    try {
      // 优先使用 Electron clipboard，fallback 到 navigator.clipboard
      if (window.electronAPI) {
        await (window.electronAPI as any).writeClipboard(code)
      } else {
        await navigator.clipboard.writeText(code)
      }
      setCopied(blockId)
      message.success('已复制到剪贴板')
      setTimeout(() => setCopied(null), 2000)
    } catch {
      // 最终 fallback：textarea + execCommand
      try {
        const textarea = document.createElement('textarea')
        textarea.value = code
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
        setCopied(blockId)
        message.success('已复制到剪贴板')
        setTimeout(() => setCopied(null), 2000)
      } catch {
        message.error('复制失败，请手动选中复制')
      }
    }
  }

  const toggleExpand = (blockId: string) => {
    setExpandedBlocks((prev) => {
      const next = new Set(prev)
      if (next.has(blockId)) {
        next.delete(blockId)
      } else {
        next.add(blockId)
      }
      return next
    })
  }

  const toggleFormat = (blockId: string) => {
    setFormattedBlocks((prev) => {
      const next = new Set(prev)
      if (next.has(blockId)) {
        next.delete(blockId)
      } else {
        next.add(blockId)
      }
      return next
    })
  }

  // 自定义代码块组件
  const CodeBlock: Components['code'] = ({ className, children }) => {
    // 内联代码使用简单样式
    const isInline = !className
    if (isInline) {
      return (
        <code
          style={{
            background: '#2d2d2d',
            color: '#f8f8f2',
            padding: '2px 6px',
            borderRadius: 4,
            fontFamily: '"Fira Code", "Consolas", "Monaco", monospace',
            fontSize: '0.9em',
          }}
        >
          {children}
        </code>
      )
    }

    const match = /language-(\w+)/.exec(className || '')
    const language = match ? match[1] : 'text'
    // 正确提取代码内容：处理 React 元素对象和字符串
    const extractText = (node: React.ReactNode): string => {
      if (typeof node === 'string') return node
      if (typeof node === 'number') return String(node)
      if (Array.isArray(node)) return node.map(extractText).join('')
      if (node && typeof node === 'object' && 'props' in node) {
        return extractText((node as React.ReactElement).props.children)
      }
      return ''
    }
    const originalCode = extractText(children).replace(/\n$/, '')
    const blockId = `block-${Math.random().toString(36).substr(2, 9)}`
    
    // JSON 格式化处理
    const isJson = language === 'json' || isValidJson(originalCode)
    // JSON 默认格式化显示，除非用户点击压缩
    const isFormatted = !formattedBlocks.has(blockId)  // 反转逻辑：默认格式化
    const code = isJson && isValidJson(originalCode) 
      ? (isFormatted ? formatJson(originalCode) : minifyJson(originalCode))
      : originalCode
    
    const isLongCode = code.split('\n').length > 15
    const shouldCollapse = isLongCode && !expandedBlocks.has(blockId)
    const displayCode = shouldCollapse ? code.split('\n').slice(0, 15).join('\n') + '\n...' : code

    // 如果是 mermaid 流程图，使用特殊渲染
    if (language === 'mermaid') {
      return (
        <Card
          size="small"
          title={
            <Space>
              <Tag color="purple">Mermaid 流程图</Tag>
            </Space>
          }
          style={{ marginBottom: 16, background: '#1e1e1e' }}
        >
          <pre className="mermaid" style={{ color: '#fff', fontSize: '14px' }}>
            {code}
          </pre>
        </Card>
      )
    }

    return (
      <div
        className="code-block"
        style={{
          position: 'relative',
          marginBottom: 16,
          borderRadius: 8,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '8px 16px',
            background: '#2d2d2d',
            borderBottom: '1px solid #404040',
          }}
        >
          <Space>
            {language && <Tag color={isJson ? 'orange' : 'blue'}>{language}</Tag>}
            <Text style={{ color: '#858585', fontSize: 12 }}>
              {code.split('\n').length} 行
            </Text>
            {isJson && isValidJson(originalCode) && (
              <Text style={{ color: '#858585', fontSize: 12 }}>
                | {isFormatted ? '已格式化' : '已压缩'}
              </Text>
            )}
          </Space>
          <Space>
            {isJson && isValidJson(originalCode) && (
              <Tooltip title={isFormatted ? '压缩 JSON' : '格式化 JSON'}>
                <Button
                  type="text"
                  size="small"
                  icon={isFormatted ? <CompressOutlined /> : <FormatPainterOutlined />}
                  onClick={() => toggleFormat(blockId)}
                  style={{ color: '#f59e0b' }}
                >
                  {isFormatted ? '压缩' : '格式化'}
                </Button>
              </Tooltip>
            )}
            {isLongCode && (
              <Button
                type="text"
                size="small"
                icon={expandedBlocks.has(blockId) ? <UpOutlined /> : <DownOutlined />}
                onClick={() => toggleExpand(blockId)}
                style={{ color: '#858585' }}
              >
                {expandedBlocks.has(blockId) ? '收起' : '展开'}
              </Button>
            )}
            <Tooltip title={copied === blockId ? '已复制' : '复制代码'}>
              <Button
                type="text"
                size="small"
                icon={copied === blockId ? <CheckOutlined /> : <CopyOutlined />}
                onClick={() => handleCopy(code, blockId)}
                style={{ color: copied === blockId ? '#22c55e' : '#858585' }}
              />
            </Tooltip>
          </Space>
        </div>
        <SyntaxHighlighter
          style={customStyle}
          language={isJson ? 'json' : language || 'text'}
          PreTag="div"
          showLineNumbers={!shouldCollapse}
          lineNumberStyle={{
            minWidth: '3em',
            paddingRight: '1em',
            color: '#858585',
            userSelect: 'none',
          }}
        >
          {displayCode}
        </SyntaxHighlighter>
      </div>
    )
  }

  // 自定义引用块组件
  const Blockquote: Components['blockquote'] = ({ children }) => (
    <blockquote
      style={{
        borderLeft: '4px solid #0ea5e9',
        paddingLeft: 16,
        margin: '16px 0',
        color: '#a1a1a1',
        fontStyle: 'italic',
        background: 'rgba(14, 165, 233, 0.05)',
        padding: '12px 16px',
        borderRadius: '0 8px 8px 0',
      }}
    >
      {children}
    </blockquote>
  )

  // 自定义链接组件
  const Link: Components['a'] = ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ color: '#38bdf8' }}
    >
      {children}
    </a>
  )

  const components: Components = {
    code: CodeBlock,
    blockquote: Blockquote,
    a: Link,
    h1: ({ children }) => (
      <h1 style={{ color: '#fff', marginTop: 24, marginBottom: 16 }}>
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2 style={{ color: '#fff', marginTop: 24, marginBottom: 16 }}>
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 style={{ color: '#fff', marginTop: 20, marginBottom: 12 }}>
        {children}
      </h3>
    ),
    p: ({ children }) => (
      <p style={{ marginBottom: 16, lineHeight: 1.8 }}>
        {children}
      </p>
    ),
    ul: ({ children }) => (
      <ul style={{ paddingLeft: 24, marginBottom: 16 }}>
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol style={{ paddingLeft: 24, marginBottom: 16 }}>
        {children}
      </ol>
    ),
    li: ({ children }) => (
      <li style={{ marginBottom: 8 }}>
        {children}
      </li>
    ),
    table: ({ children }) => (
      <div style={{ overflowX: 'auto', marginBottom: 16 }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            border: '1px solid #404040',
          }}
        >
          {children}
        </table>
      </div>
    ),
    th: ({ children }) => (
      <th
        style={{
          background: '#2d2d2d',
          padding: '8px 12px',
          border: '1px solid #404040',
          textAlign: 'left',
          fontWeight: 600,
        }}
      >
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td style={{ padding: '8px 12px', border: '1px solid #404040' }}>
        {children}
      </td>
    ),
    hr: () => <hr style={{ border: 'none', borderTop: '1px solid #404040', margin: '24px 0' }} />,
    // 处理 HTML 高亮
    mark: ({ children }) => (
      <mark
        style={{
          backgroundColor: '#fef08a',
          color: '#000',
          padding: '2px 4px',
          borderRadius: '4px',
        }}
      >
        {children}
      </mark>
    ),
    // 处理 strong（重点）
    strong: ({ children }) => (
      <strong
        style={{
          fontWeight: 'bold',
          color: '#ef4444',
        }}
      >
        {children}
      </strong>
    ),
  }

  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={components}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  )
}
