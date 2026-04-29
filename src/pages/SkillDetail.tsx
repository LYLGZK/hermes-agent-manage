import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Typography, Space, Button, Spin, Tag, Tabs, Table, Empty, message, Tooltip } from 'antd'
import {
  ArrowLeftOutlined,
  EditOutlined,
  EyeOutlined,
  SaveOutlined,
  CloseOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  CodeOutlined,
  FileOutlined,
  ApiOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import MarkdownRenderer from '../components/Markdown/MarkdownRenderer'
import type { SkillLinkedFile } from '../types'

const { Title, Text } = Typography

// 文件类型对应的标签颜色和图标
const fileTypeConfig: Record<string, { color: string; label: string; icon: React.ReactNode }> = {
  references: { color: 'blue', label: '参考文档', icon: <FileTextOutlined /> },
  templates: { color: 'purple', label: '模板', icon: <CodeOutlined /> },
  scripts: { color: 'green', label: '脚本', icon: <CodeOutlined /> },
  assets: { color: 'orange', label: '资源', icon: <FileOutlined /> },
  other: { color: 'default', label: '其他', icon: <FileOutlined /> },
}

export default function SkillDetailPage() {
  const { skillId } = useParams<{ skillId: string }>()
  const navigate = useNavigate()
  const { skills, currentSkillDetail, mcpServers, loadSkillDetail, saveSkillMd, clearSkillDetail, loadMcpServers, isLoading } = useHermesStore()

  const [editMode, setEditMode] = useState(false)
  const [editContent, setEditContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [activeFile, setActiveFile] = useState<SkillLinkedFile | null>(null)
  const [fileContent, setFileContent] = useState('')
  const [fileLoading, setFileLoading] = useState(false)

  // 根据 skillId 找到对应 skill 的 path
  const skill = skills.find(s => s.id === skillId)

  useEffect(() => {
    if (skill?.path) {
      loadSkillDetail(skill.path)
    }
    // 同时加载 MCP server 列表（如果尚未加载）
    if (mcpServers.length === 0) {
      loadMcpServers()
    }
    return () => {
      clearSkillDetail()
    }
  }, [skill?.path])

  // 进入编辑模式
  const handleEdit = () => {
    if (currentSkillDetail) {
      setEditContent(currentSkillDetail.skillMdContent)
      setEditMode(true)
    }
  }

  // 保存编辑
  const handleSave = async () => {
    if (!currentSkillDetail) return
    const skillMdPath = `${currentSkillDetail.path}/SKILL.md`
    setSaving(true)
    try {
      await saveSkillMd(skillMdPath, editContent)
      message.success('保存成功')
      setEditMode(false)
    } catch (err: any) {
      message.error(err.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  // 取消编辑
  const handleCancelEdit = () => {
    setEditMode(false)
    setEditContent('')
  }

  // 点击关联文件
  const handleFileClick = async (file: SkillLinkedFile) => {
    setActiveFile(file)
    setFileLoading(true)
    try {
      const { readSkillFile } = await import('../utils/hermesService')
      const content = await readSkillFile(file.path)
      setFileContent(content)
    } catch (err: any) {
      setFileContent(`读取文件失败: ${err.message}`)
    } finally {
      setFileLoading(false)
    }
  }

  // 返回列表
  const handleBack = () => {
    navigate('/skills')
  }

  // 格式化文件大小
  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  if (!skill?.path) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty description="未找到该技能">
          <Button onClick={handleBack}>返回技能列表</Button>
        </Empty>
      </div>
    )
  }

  if (isLoading && !currentSkillDetail) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">正在加载技能详情...</Text>
        </div>
      </div>
    )
  }

  if (!currentSkillDetail) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty description="无法加载技能详情">
          <Button onClick={handleBack}>返回技能列表</Button>
        </Empty>
      </div>
    )
  }

  // 按类型分组关联文件
  const groupedFiles = currentSkillDetail.linkedFiles.reduce((acc, file) => {
    if (!acc[file.type]) acc[file.type] = []
    acc[file.type].push(file)
    return acc
  }, {} as Record<string, SkillLinkedFile[]>)

  // 关联文件表格列定义
  const fileColumns = [
    {
      title: '文件名',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: SkillLinkedFile) => (
        <Space>
          {fileTypeConfig[record.type]?.icon || <FileOutlined />}
          <a onClick={() => handleFileClick(record)} style={{ color: '#1890ff' }}>
            {name}
          </a>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: string) => {
        const config = fileTypeConfig[type] || fileTypeConfig.other
        return <Tag color={config.color}>{config.label}</Tag>
      },
    },
    {
      title: '大小',
      dataIndex: 'size',
      key: 'size',
      width: 100,
      render: (size: number) => formatSize(size),
    },
    {
      title: '修改时间',
      dataIndex: 'modifiedAt',
      key: 'modifiedAt',
      width: 180,
      render: (date: string) => new Date(date).toLocaleString(),
    },
  ]

  return (
    <div>
      {/* 顶部导航栏 */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={handleBack}
          style={{ marginRight: 12 }}
        >
          返回列表
        </Button>
        <Title level={3} style={{ margin: 0, flex: 1 }}>
          {currentSkillDetail.name}
        </Title>
        <Space>
          {currentSkillDetail.category && (
            <Tag color="blue">{currentSkillDetail.category}</Tag>
          )}
          <Tag color={currentSkillDetail.enabled ? 'green' : 'default'}>
            {currentSkillDetail.enabled ? '已启用' : '已禁用'}
          </Tag>
        </Space>
      </div>

      {/* 技能描述 */}
      {currentSkillDetail.description && (
        <Card size="small" variant="borderless" style={{ background: '#1a1a1a', marginBottom: 16 }}>
          <Text type="secondary">{currentSkillDetail.description}</Text>
        </Card>
      )}

      {/* 主体内容区 - Tabs */}
      <Tabs
        defaultActiveKey="skillmd"
        items={[
          {
            key: 'skillmd',
            label: (
              <Space>
                <FileTextOutlined />
                SKILL.md
              </Space>
            ),
            children: (
              <Card
                variant="borderless"
                title={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Space>
                      <Text strong>SKILL.md</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {currentSkillDetail.path}/SKILL.md
                      </Text>
                    </Space>
                    <Space>
                      {editMode ? (
                        <>
                          <Button
                            icon={<SaveOutlined />}
                            type="primary"
                            size="small"
                            loading={saving}
                            onClick={handleSave}
                          >
                            保存
                          </Button>
                          <Button
                            icon={<CloseOutlined />}
                            size="small"
                            onClick={handleCancelEdit}
                          >
                            取消
                          </Button>
                        </>
                      ) : (
                        <>
                          <Tooltip title="预览模式">
                            <Button
                              icon={<EyeOutlined />}
                              size="small"
                              type="primary"
                              ghost
                            />
                          </Tooltip>
                          <Button
                            icon={<EditOutlined />}
                            size="small"
                            onClick={handleEdit}
                          >
                            编辑
                          </Button>
                        </>
                      )}
                    </Space>
                  </div>
                }
              >
                {editMode ? (
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    style={{
                      width: '100%',
                      minHeight: 500,
                      background: '#0d0d0d',
                      color: '#e0e0e0',
                      border: '1px solid #333',
                      borderRadius: 6,
                      padding: 12,
                      fontFamily: 'Monaco, Menlo, "Courier New", monospace',
                      fontSize: 13,
                      lineHeight: 1.6,
                      resize: 'vertical',
                      outline: 'none',
                    }}
                    spellCheck={false}
                  />
                ) : (
                  <MarkdownRenderer content={currentSkillDetail.skillMdContent} />
                )}
              </Card>
            ),
          },
          {
            key: 'files',
            label: (
              <Space>
                <FolderOpenOutlined />
                关联文件
                {currentSkillDetail.linkedFiles.length > 0 && (
                  <Tag>{currentSkillDetail.linkedFiles.length}</Tag>
                )}
              </Space>
            ),
            children: (
              <div>
                {currentSkillDetail.linkedFiles.length === 0 ? (
                  <Card variant="borderless">
                    <Empty description="该技能没有关联文件" />
                  </Card>
                ) : (
                  <>
                    {/* 按类型分组的标签概览 */}
                    <div style={{ marginBottom: 16 }}>
                      <Space wrap>
                        {Object.entries(groupedFiles).map(([type, files]) => {
                          const config = fileTypeConfig[type] || fileTypeConfig.other
                          return (
                            <Tag key={type} color={config.color} icon={config.icon}>
                              {config.label} ({files.length})
                            </Tag>
                          )
                        })}
                      </Space>
                    </div>

                    {/* 文件列表表格 */}
                    <Card variant="borderless" style={{ marginBottom: 16 }}>
                      <Table
                        dataSource={currentSkillDetail.linkedFiles}
                        columns={fileColumns}
                        rowKey="path"
                        size="small"
                        pagination={false}
                      />
                    </Card>

                    {/* 文件内容预览区 */}
                    {activeFile && (
                      <Card
                        variant="borderless"
                        title={
                          <Space>
                            <FileTextOutlined />
                            <Text strong>{activeFile.name}</Text>
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              {activeFile.path}
                            </Text>
                          </Space>
                        }
                        extra={
                          <Button
                            size="small"
                            onClick={() => setActiveFile(null)}
                          >
                            关闭
                          </Button>
                        }
                      >
                        {fileLoading ? (
                          <div style={{ textAlign: 'center', padding: 20 }}>
                            <Spin />
                          </div>
                        ) : (
                          <pre
                            style={{
                              background: '#0d0d0d',
                              padding: 16,
                              borderRadius: 6,
                              overflow: 'auto',
                              maxHeight: 500,
                              fontSize: 13,
                              lineHeight: 1.6,
                              margin: 0,
                              color: '#e0e0e0',
                            }}
                          >
                            {fileContent}
                          </pre>
                        )}
                      </Card>
                    )}
                  </>
                )}
              </div>
            ),
          },
          {
            key: 'mcp',
            label: (
              <Space>
                <ApiOutlined />
                MCP 服务
                {currentSkillDetail.mcpServers.length > 0 && (
                  <Tag color="cyan">{currentSkillDetail.mcpServers.length}</Tag>
                )}
              </Space>
            ),
            children: (
              <div>
                {currentSkillDetail.mcpServers.length === 0 ? (
                  <Card variant="borderless">
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="该技能未引用任何 MCP 服务"
                    />
                  </Card>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {currentSkillDetail.mcpServers.map((serverName) => {
                      const serverInfo = mcpServers.find(s => s.name === serverName)
                      const tools = serverInfo?.tools || []
                      const isStdio = serverInfo?.transport === 'stdio'
                      const transportLabel = isStdio ? 'Stdio' : 'HTTP / SSE'
                      const transportColor = isStdio ? 'green' : 'blue'
                      // 协议地址：stdio 显示 command + args；http 显示 url
                      const address = isStdio
                        ? [serverInfo?.command, ...(serverInfo?.args || [])].filter(Boolean).join(' ')
                        : serverInfo?.url || '-'

                      return (
                        <Card
                          key={serverName}
                          variant="borderless"
                          style={{ background: '#141414' }}
                          title={
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <ApiOutlined style={{ fontSize: 18, color: '#13c2c2' }} />
                              <Text strong style={{ fontSize: 16 }}>{serverName}</Text>
                              {!serverInfo && (
                                <Tag color="default">未配置</Tag>
                              )}
                            </div>
                          }
                        >
                          {/* 连接信息行 */}
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                            gap: 12,
                            marginBottom: tools.length > 0 ? 20 : 0,
                          }}>
                            {/* 协议方式 */}
                            <div style={{
                              background: '#1a1a1a',
                              borderRadius: 8,
                              padding: '10px 14px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                            }}>
                              <span style={{ fontSize: 16 }}>
                                {isStdio ? '⌨️' : '🌐'}
                              </span>
                              <div>
                                <div style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>协议方式</div>
                                <Tag color={transportColor} style={{ margin: 0 }}>
                                  {serverInfo ? transportLabel : '未知'}
                                </Tag>
                              </div>
                            </div>

                            {/* 协议地址 */}
                            <div style={{
                              background: '#1a1a1a',
                              borderRadius: 8,
                              padding: '10px 14px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              gridColumn: isStdio ? 'span 2' : 'span 1',
                            }}>
                              <span style={{ fontSize: 16 }}>
                                {isStdio ? '💻' : '🔗'}
                              </span>
                              <div style={{ overflow: 'hidden', flex: 1 }}>
                                <div style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>协议地址</div>
                                <Text
                                  code
                                  style={{ fontSize: 13, wordBreak: 'break-all' }}
                                >
                                  {serverInfo ? address : '-'}
                                </Text>
                              </div>
                            </div>

                            {/* 工具数量 */}
                            <div style={{
                              background: '#1a1a1a',
                              borderRadius: 8,
                              padding: '10px 14px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                            }}>
                              <ToolOutlined style={{ fontSize: 16, color: '#13c2c2' }} />
                              <div>
                                <div style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>支持工具</div>
                                <Text strong style={{ fontSize: 16, color: '#13c2c2' }}>
                                  {tools.length}
                                </Text>
                                <Text type="secondary" style={{ fontSize: 12, marginLeft: 4 }}>个</Text>
                              </div>
                            </div>

                            {/* 启用状态 */}
                            <div style={{
                              background: '#1a1a1a',
                              borderRadius: 8,
                              padding: '10px 14px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                            }}>
                              <span style={{ fontSize: 16 }}>
                                {serverInfo?.enabled !== false ? '✅' : '⏸️'}
                              </span>
                              <div>
                                <div style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>状态</div>
                                <Tag color={serverInfo?.enabled !== false ? 'success' : 'default'} style={{ margin: 0 }}>
                                  {serverInfo?.enabled !== false ? '已启用' : '已禁用'}
                                </Tag>
                              </div>
                            </div>
                          </div>

                          {/* 工具列表 */}
                          {tools.length > 0 && (
                            <div>
                              <div style={{
                                fontSize: 13,
                                color: '#999',
                                marginBottom: 8,
                                paddingBottom: 8,
                                borderBottom: '1px solid #262626',
                              }}>
                                <ToolOutlined style={{ marginRight: 6 }} />
                                工具列表
                              </div>
                              <Table
                                dataSource={tools}
                                rowKey="name"
                                size="small"
                                pagination={false}
                                columns={[
                                  {
                                    title: '工具名',
                                    dataIndex: 'toolName',
                                    key: 'toolName',
                                    width: '30%',
                                    render: (toolName: string, record: any) => (
                                      <Tooltip title={record.name} placement="topLeft">
                                        <Text code style={{ fontSize: 13, cursor: 'help' }}>
                                          {toolName}
                                        </Text>
                                      </Tooltip>
                                    ),
                                  },
                                  {
                                    title: '描述',
                                    dataIndex: 'description',
                                    key: 'description',
                                    render: (desc: string) => (
                                      <Text type="secondary">{desc || '-'}</Text>
                                    ),
                                  },
                                  {
                                    title: '参数',
                                    dataIndex: 'parameters',
                                    key: 'parameters',
                                    width: 200,
                                    render: (params: any[] | undefined) => {
                                      if (!params || params.length === 0) {
                                        return <Text type="secondary" style={{ fontSize: 12 }}>-</Text>
                                      }
                                      return (
                                        <Space wrap size={4}>
                                          {params.map(p => (
                                            <Tag
                                              key={p.name}
                                              style={{ fontSize: 11, margin: 0, lineHeight: '18px' }}
                                              color={p.required ? 'blue' : 'default'}
                                            >
                                              {p.name}
                                              {p.required && <span style={{ color: '#ff4d4f' }}>*</span>}
                                            </Tag>
                                          ))}
                                        </Space>
                                      )
                                    },
                                  },
                                ]}
                              />
                            </div>
                          )}
                        </Card>
                      )
                    })}
                  </div>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  )
}
