import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Typography, Space, Button, Spin, Tag, Divider } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import MarkdownRenderer from '../components/Markdown/MarkdownRenderer'

const { Title, Text } = Typography

export default function SessionDetailPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const { currentSession, loadSessionDetail, hermesPath, isLoading } = useHermesStore()

  useEffect(() => {
    if (sessionId && hermesPath) {
      loadSessionDetail(sessionId)
    }
  }, [sessionId, hermesPath])

  if (!sessionId) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Text type="danger">无效的会话 ID</Text>
      </div>
    )
  }

  if (isLoading && !currentSession) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">正在加载会话详情...</Text>
        </div>
      </div>
    )
  }

  if (!currentSession) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Text type="secondary">会话不存在或已被删除</Text>
      </div>
    )
  }

  const renderMessages = () => {
    if (currentSession.messages && currentSession.messages.length > 0) {
      const messages = currentSession.messages
      return messages.map((msg, index) => (
        <Card
          key={msg.id || index}
          size="small"
          style={{
            marginBottom: 16,
            background: msg.role === 'user' ? 'rgba(14, 165, 233, 0.1)' : 'rgba(34, 197, 94, 0.1)',
            borderLeft: `3px solid ${msg.role === 'user' ? '#0ea5e9' : '#22c55e'}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <Tag color={msg.role === 'user' ? 'blue' : 'green'}>
              {msg.role === 'user' ? '用户' : '助手'}
            </Tag>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {new Date(msg.timestamp).toLocaleString()}
            </Text>
          </div>
          <MarkdownRenderer content={msg.content} />
        </Card>
      ))
    }

    // 如果没有 messages 但有 content
    if (currentSession.content || currentSession.summary) {
      return (
        <MarkdownRenderer content={currentSession.content || currentSession.summary || ''} />
      )
    }

    return (
      <Text type="secondary">暂无内容</Text>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/sessions')}
          >
            返回
          </Button>
          <Title level={3} style={{ margin: 0 }}>
            {currentSession.name}
          </Title>
        </Space>
      </div>

      <Card variant="borderless">
        <div style={{ marginBottom: 16 }}>
          <Space split={<Divider type="vertical" />}>
            <Text type="secondary">
              创建时间: {new Date(currentSession.createdAt).toLocaleString()}
            </Text>
            <Text type="secondary">
              更新时间: {new Date(currentSession.updatedAt).toLocaleString()}
            </Text>
          </Space>
        </div>

        {currentSession.summary && !currentSession.metadata?.messages && (
          <>
            <Title level={5}>摘要</Title>
            <Text style={{ display: 'block', marginBottom: 16 }}>
              {currentSession.summary}
            </Text>
            <Divider />
          </>
        )}

        <Title level={5}>会话内容</Title>
        <div style={{ maxHeight: 'calc(100vh - 400px)', overflowY: 'auto' }}>
          {renderMessages()}
        </div>
      </Card>
    </div>
  )
}
