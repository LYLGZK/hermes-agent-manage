import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Typography, Space, Button, Spin, Tag, Table, Empty } from 'antd'
import {
  ArrowLeftOutlined,
  ApiOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'

const { Title, Text } = Typography

export default function McpServerDetailPage() {
  const { serverName } = useParams<{ serverName: string }>()
  const navigate = useNavigate()
  const { mcpServers, hermesPath, loadMcpServers, isLoading } = useHermesStore()

  useEffect(() => {
    if (hermesPath && mcpServers.length === 0) {
      loadMcpServers()
    }
  }, [hermesPath])

  const server = mcpServers.find(s => s.name === serverName)

  if (!hermesPath) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Text type="secondary">请先设置 Hermes 路径</Text>
      </div>
    )
  }

  if (isLoading && mcpServers.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">正在加载 MCP 服务...</Text>
        </div>
      </div>
    )
  }

  if (!server) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty description="未找到该 MCP 服务">
          <Button onClick={() => navigate('/mcp-servers')}>返回 MCP 列表</Button>
        </Empty>
      </div>
    )
  }

  const isStdio = server.transport === 'stdio'
  const transportLabel = isStdio ? 'Stdio' : 'HTTP / SSE'
  const transportColor = isStdio ? 'green' : 'blue'
  const address = isStdio
    ? [server.command, ...(server.args || [])].filter(Boolean).join(' ')
    : server.url || '-'

  const toolColumns = [
    {
      title: '工具名',
      dataIndex: 'toolName',
      key: 'toolName',
      width: '30%',
      render: (toolName: string, record: any) => (
        <Button
          type="link"
          size="small"
          style={{ fontSize: 13, padding: 0, height: 'auto' }}
          onClick={() => navigate(`/mcp-servers/${encodeURIComponent(server.name)}/${encodeURIComponent(toolName)}`)}
        >
          <Text code style={{ fontSize: 13 }}>{toolName}</Text>
        </Button>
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
  ]

  return (
    <div>
      {/* 顶部导航栏 */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/mcp-servers')}
          style={{ marginRight: 12 }}
        >
          返回列表
        </Button>
        <Title level={3} style={{ margin: 0, flex: 1 }}>
          {server.name}
        </Title>
        <Space>
          <Tag color={transportColor}>{transportLabel}</Tag>
          <Tag color={server.enabled ? 'green' : 'default'}>
            {server.enabled ? '已启用' : '已禁用'}
          </Tag>
        </Space>
      </div>

      {/* 连接信息 */}
      <Card
        variant="borderless"
        style={{ background: '#141414', marginBottom: 16 }}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ApiOutlined style={{ fontSize: 18, color: '#13c2c2' }} />
            <Text strong style={{ fontSize: 16 }}>连接信息</Text>
          </div>
        }
      >
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 12,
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
                {transportLabel}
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
              <Text code style={{ fontSize: 13, wordBreak: 'break-all' }}>
                {address}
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
                {server.tools.length}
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
              {server.enabled !== false ? '✅' : '⏸️'}
            </span>
            <div>
              <div style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>状态</div>
              <Tag color={server.enabled !== false ? 'success' : 'default'} style={{ margin: 0 }}>
                {server.enabled !== false ? '已启用' : '已禁用'}
              </Tag>
            </div>
          </div>
        </div>
      </Card>

      {/* 工具列表 */}
      {server.tools.length > 0 ? (
        <Card
          variant="borderless"
          style={{ background: '#141414' }}
          title={
            <Space>
              <ToolOutlined style={{ color: '#13c2c2' }} />
              <Text strong style={{ fontSize: 16 }}>工具列表</Text>
              <Tag color="cyan">{server.tools.length}</Tag>
            </Space>
          }
        >
          <Table
            dataSource={server.tools}
            rowKey="name"
            size="small"
            pagination={false}
            columns={toolColumns}
          />
        </Card>
      ) : (
        <Card variant="borderless">
          <Empty description="该 MCP 服务暂无可用工具" />
        </Card>
      )}
    </div>
  )
}