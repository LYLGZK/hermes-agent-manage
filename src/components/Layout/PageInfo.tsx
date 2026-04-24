import { Card, Typography, Space, Divider, List, Tag, Alert } from 'antd'
import { InfoCircleOutlined, FolderOutlined, ToolOutlined } from '@ant-design/icons'

const { Title, Text } = Typography

interface PageInfoProps {
  title: string
  description: string
  location: string
  operations: string[]
  tips?: string[]
}

export default function PageInfo({ title, description, location, operations, tips }: PageInfoProps) {
  return (
    <Card
      variant="borderless"
      style={{
        marginBottom: 16,
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
        border: '1px solid #2d2d2d',
      }}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        {/* 标题 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <InfoCircleOutlined style={{ color: '#0ea5e9', fontSize: 20 }} />
          <Title level={5} style={{ margin: 0, color: '#fff' }}>
            {title}
          </Title>
        </div>

        {/* 功能说明 */}
        <div>
          <Text type="secondary" style={{ fontSize: 14 }}>
            {description}
          </Text>
        </div>

        <Divider style={{ margin: '8px 0', borderColor: '#2d2d2d' }} />

        {/* 文件位置 */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <FolderOutlined style={{ color: '#f59e0b', fontSize: 16 }} />
          <div>
            <Text strong style={{ color: '#a1a1aa', fontSize: 12 }}>数据位置</Text>
            <br />
            <Tag color="orange" style={{ marginTop: 4 }}>
              {location}
            </Tag>
          </div>
        </div>

        <Divider style={{ margin: '8px 0', borderColor: '#2d2d2d' }} />

        {/* 操作说明 */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <ToolOutlined style={{ color: '#22c55e', fontSize: 16 }} />
          <div style={{ flex: 1 }}>
            <Text strong style={{ color: '#a1a1aa', fontSize: 12 }}>操作指南</Text>
            <List
              size="small"
              dataSource={operations}
              renderItem={(item) => (
                <List.Item style={{ padding: '4px 0', border: 'none', color: '#e5e5e5', fontSize: 13 }}>
                  • {item}
                </List.Item>
              )}
              style={{ marginTop: 4 }}
            />
          </div>
        </div>

        {/* 提示 */}
        {tips && tips.length > 0 && (
          <>
            <Divider style={{ margin: '8px 0', borderColor: '#2d2d2d' }} />
            <Alert
              type="info"
              showIcon
              style={{
                background: 'rgba(14, 165, 233, 0.1)',
                border: '1px solid rgba(14, 165, 233, 0.3)',
              }}
              message={
                <div>
                  {tips.map((tip, index) => (
                    <Text key={index} style={{ color: '#a1a1aa', fontSize: 12, display: 'block' }}>
                      {tip}
                    </Text>
                  ))}
                </div>
              }
            />
          </>
        )}
      </Space>
    </Card>
  )
}