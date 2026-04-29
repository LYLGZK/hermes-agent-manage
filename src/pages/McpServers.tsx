import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Typography, Space, Tag, Button, Empty, Spin, Input, Row, Col } from 'antd'
import { ApiOutlined, SearchOutlined, RightOutlined } from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'

const { Title, Text } = Typography

export default function McpServersPage() {
  const { mcpServers, hermesPath, loadMcpServers, isLoading } = useHermesStore()
  const navigate = useNavigate()
  const [searchText, setSearchText] = useState('')

  useEffect(() => {
    if (hermesPath) {
      loadMcpServers()
    }
  }, [hermesPath])

  const filteredServers = mcpServers.filter(server =>
    server.name.toLowerCase().includes(searchText.toLowerCase())
  )

  const totalServers = mcpServers.length
  const enabledServers = mcpServers.filter(s => s.enabled).length
  const totalTools = mcpServers.reduce((sum, s) => sum + s.tools.length, 0)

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

  return (
    <div>
      {/* 统计信息 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col>
          <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
            <Space>
              <Text type="secondary">服务总数</Text>
              <Tag color="blue" style={{ fontSize: 14, padding: '2px 8px' }}>
                {totalServers}
              </Tag>
            </Space>
          </Card>
        </Col>
        <Col>
          <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
            <Space>
              <Text type="secondary">已启用</Text>
              <Tag color="green" style={{ fontSize: 14, padding: '2px 8px' }}>
                {enabledServers}
              </Tag>
            </Space>
          </Card>
        </Col>
        <Col>
          <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
            <Space>
              <Text type="secondary">工具总数</Text>
              <Tag color="cyan" style={{ fontSize: 14, padding: '2px 8px' }}>
                {totalTools}
              </Tag>
            </Space>
          </Card>
        </Col>
      </Row>

      {/* 标题和搜索 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>
          MCP 管理
        </Title>
        <Space>
          <Input
            placeholder="搜索 MCP 服务..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Button onClick={() => loadMcpServers()}>刷新</Button>
        </Space>
      </div>

      {filteredServers.length === 0 ? (
        <Card variant="borderless">
          <Empty description={mcpServers.length === 0 ? '暂无 MCP 服务数据' : '未找到匹配的 MCP 服务'} />
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filteredServers.map((server) => {
            const isStdio = server.transport === 'stdio'
            const transportLabel = isStdio ? 'Stdio' : 'HTTP / SSE'
            const transportColor = isStdio ? 'green' : 'blue'
            const address = isStdio
              ? [server.command, ...(server.args || [])].filter(Boolean).join(' ')
              : server.url || '-'

            return (
              <Card
                key={server.name}
                size="small"
                variant="borderless"
                style={{
                  background: '#1a1a1a',
                  cursor: 'pointer',
                  transition: 'background 0.2s, box-shadow 0.2s',
                }}
                hoverable
                onClick={() => navigate(`/mcp-servers/${encodeURIComponent(server.name)}`)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ flex: 1 }}>
                    <Space>
                      <ApiOutlined style={{ fontSize: 18, color: '#13c2c2' }} />
                      <Text strong style={{ fontSize: 16 }}>{server.name}</Text>
                      <Tag color={transportColor}>{transportLabel}</Tag>
                      <Tag color={server.enabled ? 'green' : 'default'}>
                        {server.enabled ? '已启用' : '已禁用'}
                      </Tag>
                    </Space>
                    <div style={{ marginTop: 6 }}>
                      <Text type="secondary" style={{ fontSize: 13 }}>
                        {address}
                      </Text>
                    </div>
                    {server.tools.length > 0 && (
                      <div style={{ marginTop: 4 }}>
                        <Space size={4}>
                          <Tag color="cyan" style={{ fontSize: 11 }}>
                            {server.tools.length} 个工具
                          </Tag>
                          {server.tools.slice(0, 3).map(t => (
                            <Tag
                              key={t.name}
                              style={{ fontSize: 11, cursor: 'pointer' }}
                              color="cyan"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/mcp-servers/${encodeURIComponent(server.name)}/${encodeURIComponent(t.toolName)}`)
                              }}
                            >
                              {t.toolName}
                            </Tag>
                          ))}
                          {server.tools.length > 3 && (
                            <Tag style={{ fontSize: 11 }}>+{server.tools.length - 3}</Tag>
                          )}
                        </Space>
                      </div>
                    )}
                  </div>
                  <RightOutlined style={{ color: '#666', marginLeft: 4 }} />
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}