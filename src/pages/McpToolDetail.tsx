import { useParams, useNavigate } from 'react-router-dom'
import { Card, Typography, Space, Button, Tag, Descriptions, Empty, Spin } from 'antd'
import {
  ArrowLeftOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'

const { Title, Text } = Typography

export default function McpToolDetailPage() {
  const { serverName, toolName } = useParams<{ serverName: string; toolName: string }>()
  const navigate = useNavigate()
  const { mcpServers } = useHermesStore()

  const server = mcpServers.find(s => s.name === serverName)
  const tool = server?.tools.find(t => t.toolName === toolName)

  if (!server || !tool) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty description="未找到该工具">
          <Button onClick={() => navigate(`/mcp-servers/${encodeURIComponent(serverName || '')}`)}>
            返回服务详情
          </Button>
        </Empty>
      </div>
    )
  }

  return (
    <div>
      {/* 顶部导航 */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/mcp-servers/${encodeURIComponent(server.name)}`)}
          style={{ marginRight: 12 }}
        >
          返回 {server.name}
        </Button>
        <Title level={3} style={{ margin: 0, flex: 1 }}>
          <ToolOutlined style={{ color: '#13c2c2', marginRight: 8 }} />
          {tool.toolName}
        </Title>
        <Tag color={tool.enabled ? 'green' : 'default'}>
          {tool.enabled ? '已启用' : '已禁用'}
        </Tag>
      </div>

      {/* 基本信息 */}
      <Card
        variant="borderless"
        style={{ background: '#141414', marginBottom: 16 }}
        title={
          <Space>
            <Text strong style={{ fontSize: 16 }}>基本信息</Text>
          </Space>
        }
      >
        <Descriptions
          column={1}
          size="small"
          labelStyle={{ color: '#888', fontSize: 13, minWidth: 100 }}
          contentStyle={{ fontSize: 13 }}
        >
          <Descriptions.Item label="工具全名">
            <Text code>{tool.name}</Text>
          </Descriptions.Item>
          <Descriptions.Item label="工具短名">
            <Text code>{tool.toolName}</Text>
          </Descriptions.Item>
          <Descriptions.Item label="所属服务">
            <Tag color="cyan">{tool.serverName}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="描述">
            <Text>{tool.description || '-'}</Text>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* 参数列表 */}
      <Card
        variant="borderless"
        style={{ background: '#141414' }}
        title={
          <Space>
            <Text strong style={{ fontSize: 16 }}>参数列表</Text>
            {tool.parameters && tool.parameters.length > 0 && (
              <Tag color="blue">{tool.parameters.length}</Tag>
            )}
          </Space>
        }
      >
        {tool.parameters && tool.parameters.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {tool.parameters.map((param, index) => (
              <div
                key={param.name}
                style={{
                  background: '#1a1a1a',
                  borderRadius: 8,
                  padding: '12px 16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Text code strong style={{ fontSize: 14 }}>{param.name}</Text>
                  <Tag color={param.type === 'string' ? 'blue' : param.type === 'number' ? 'orange' : param.type === 'boolean' ? 'green' : 'default'}>
                    {param.type}
                  </Tag>
                  {param.required && (
                    <Tag color="red" style={{ fontSize: 11 }}>必填</Tag>
                  )}
                  {!param.required && (
                    <Tag style={{ fontSize: 11 }}>可选</Tag>
                  )}
                </div>
                {param.description && (
                  <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: param.default !== undefined ? 4 : 0 }}>
                    {param.description}
                  </Text>
                )}
                {param.default !== undefined && (
                  <div style={{ fontSize: 12 }}>
                    <Text type="secondary">默认值：</Text>
                    <Text code style={{ fontSize: 12 }}>{String(param.default)}</Text>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Empty description="该工具无参数" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </Card>
    </div>
  )
}