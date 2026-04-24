import { useEffect, useState } from 'react'
import { Card, Typography, Space, Tag, Button, Empty, Modal, Spin, Select } from 'antd'
import { FileTextOutlined, EyeOutlined, CopyOutlined, SearchOutlined } from '@ant-design/icons'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { useHermesStore } from '../stores/hermesStore'
import { formatFileSize } from '../utils/hermesService'
import dayjs from 'dayjs'
import PageInfo from '../components/Layout/PageInfo'

const { Title, Text } = Typography

export default function LogsPage() {
  const { logs, hermesPath, loadLogs, openInEditor } = useHermesStore()
  const [selectedLog, setSelectedLog] = useState<string | null>(null)
  const [logContent, setLogContent] = useState<string>('')
  const [loadingContent, setLoadingContent] = useState(false)
  const [levelFilter, setLevelFilter] = useState<string>('all')
  const [searchText, setSearchText] = useState<string>('')

  useEffect(() => {
    if (hermesPath) {
      loadLogs()
    }
  }, [hermesPath])

  const handleViewLog = async (logPath: string) => {
    setSelectedLog(logPath)
    setLoadingContent(true)
    setLevelFilter('all')
    setSearchText('')
    try {
      const result = await (window.electronAPI as any).readFile(logPath)
      if (result.success) {
        setLogContent(result.content)
      } else {
        setLogContent(`无法读取日志文件内容: ${result.error}`)
      }
    } catch {
      setLogContent('无法读取日志文件内容')
    }
    setLoadingContent(false)
  }

  const handleOpenInEditor = async (logPath: string, logName: string) => {
    Modal.confirm({
      title: '打开文件',
      content: `是否使用系统编辑器打开 ${logName}？`,
      onOk: async () => {
        try {
          await openInEditor(logPath)
        } catch {
          // 忽略错误
        }
      },
    })
  }

  const handleCopyLog = () => {
    navigator.clipboard.writeText(logContent)
  }

  const getFilteredContent = () => {
    const lines = logContent.split('\n')
    let filtered = lines

    if (levelFilter !== 'all') {
      const levelKeywords: Record<string, string[]> = {
        error: ['ERROR', 'error', 'CRITICAL', 'critical', 'FATAL', 'fatal'],
        warn: ['WARN', 'warn', 'WARNING', 'warning'],
        info: ['INFO', 'info', 'INFORMATION'],
        debug: ['DEBUG', 'debug', 'TRACE', 'trace'],
      }
      const keywords = levelKeywords[levelFilter] || []
      filtered = lines.filter((line) => keywords.some((kw) => line.includes(kw)))
    }

    if (searchText.trim()) {
      filtered = filtered.filter((line) =>
        line.toLowerCase().includes(searchText.toLowerCase())
      )
    }

    return filtered.slice(-500).join('\n')
  }

  const getLogLanguage = (fileName: string) => {
    if (fileName.endsWith('.json')) return 'json'
    if (fileName.endsWith('.yaml') || fileName.endsWith('.yml')) return 'yaml'
    if (fileName.endsWith('.py')) return 'python'
    if (fileName.endsWith('.sh')) return 'bash'
    return 'log'
  }

  if (!hermesPath) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Text type="secondary">请先设置 Hermes 路径</Text>
      </div>
    )
  }

  return (
    <div>
      <PageInfo
        title="日志查看"
        description="查看 Hermes 运行日志文件，包括系统日志、错误日志等。支持在线预览和用系统编辑器打开。"
        location="~/.hermes/logs/"
        operations={[
          '查看日志文件列表（文件名、大小、修改时间）',
          '在线预览日志内容（显示最后 100 行）',
          '使用系统编辑器打开日志文件',
          '刷新日志列表'
        ]}
        tips={[
          '日志文件按修改时间排序，最新的在最前面',
          'ERROR 和 WARN 级别的日志会以不同颜色高亮显示',
          '大型日志文件只显示最后 100 行，建议用编辑器打开查看完整内容'
        ]}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>
          日志文件
        </Title>
        <Button onClick={() => loadLogs()}>刷新</Button>
      </div>

      {logs.length === 0 ? (
        <Card variant="borderless">
          <Empty description="暂无日志数据" />
        </Card>
      ) : (
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {logs.map((log) => (
            <Card
              key={log.name}
              size="small"
              variant="borderless"
              style={{ background: 'rgba(255,255,255,0.02)' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Space>
                  <FileTextOutlined />
                  <Text strong>{log.name}</Text>
                  <Tag>{formatFileSize(log.size)}</Tag>
                  <Text type="secondary">
                    {dayjs(log.modifiedAt).format('YYYY-MM-DD HH:mm:ss')}
                  </Text>
                </Space>
                <Space>
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => handleViewLog(log.path)}
                  >
                    预览
                  </Button>
                  <Button
                    size="small"
                    onClick={() => handleOpenInEditor(log.path, log.name)}
                  >
                    用记事本打开
                  </Button>
                </Space>
              </div>
            </Card>
          ))}
        </Space>
      )}

      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>{selectedLog?.split('/').pop() || '日志内容'}</span>
            <Tag>{logContent.split('\n').length} 行</Tag>
          </div>
        }
        open={!!selectedLog}
        onCancel={() => {
          setSelectedLog(null)
          setLogContent('')
        }}
        footer={null}
        width={1000}
      >
        {loadingContent ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <Spin size="large" />
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <Select
                value={levelFilter}
                onChange={setLevelFilter}
                style={{ width: 120 }}
                options={[
                  { value: 'all', label: '全部级别' },
                  { value: 'error', label: '🔴 ERROR' },
                  { value: 'warn', label: '🟡 WARN' },
                  { value: 'info', label: '🔵 INFO' },
                  { value: 'debug', label: '⚪ DEBUG' },
                ]}
              />
              <div style={{ flex: 1, position: 'relative' }}>
                <SearchOutlined style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: '#666' }} />
                <input
                  type="text"
                  placeholder="搜索日志内容..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '4px 8px 4px 28px',
                    background: '#2d2d2d',
                    border: '1px solid #444',
                    borderRadius: 4,
                    color: '#d4d4d4',
                    fontSize: 13,
                    outline: 'none',
                  }}
                />
              </div>
              <Button
                size="small"
                icon={<CopyOutlined />}
                onClick={handleCopyLog}
                title="复制全部日志"
              >
                复制
              </Button>
            </div>
            <SyntaxHighlighter
              language={getLogLanguage(selectedLog?.split('/').pop() || '')}
              style={oneDark}
              showLineNumbers
              lineNumberStyle={{ minWidth: '3.5em', color: '#555' }}
              customStyle={{
                margin: 0,
                borderRadius: 8,
                maxHeight: 'calc(100vh - 340px)',
                fontSize: 12,
                lineHeight: 1.5,
              }}
              wrapLines
              wrapLongLines
            >
              {getFilteredContent()}
            </SyntaxHighlighter>
          </>
        )}
      </Modal>
    </div>
  )
}
