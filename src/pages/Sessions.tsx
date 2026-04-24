import { useEffect, useState } from 'react'
import { Card, Table, Input, Typography, Space, Button, Tooltip, Collapse } from 'antd'
import { SearchOutlined, EyeOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useNavigate } from 'react-router-dom'
import { useHermesStore } from '../stores/hermesStore'
import type { Session } from '../types'
import dayjs from 'dayjs'
import PageInfo from '../components/Layout/PageInfo'

const { Title, Text } = Typography

export default function SessionsPage() {
  const navigate = useNavigate()
  const [searchText, setSearchText] = useState('')
  const { sessions, hermesPath, loadSessions, isLoading } = useHermesStore()

  useEffect(() => {
    if (hermesPath) {
      loadSessions()
    }
  }, [hermesPath])

  const filteredSessions = sessions.filter(
    (session) =>
      session.name.toLowerCase().includes(searchText.toLowerCase()) ||
      session.summary?.toLowerCase().includes(searchText.toLowerCase())
  )

  const columns: ColumnsType<Session> = [
    {
      title: '会话名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => (
        <Text strong style={{ color: '#fff' }}>
          {name}
        </Text>
      ),
    },
    {
      title: '摘要',
      dataIndex: 'summary',
      key: 'summary',
      ellipsis: true,
      render: (summary: string) => (
        <Tooltip title={summary}>
          <Text type="secondary" style={{ maxWidth: 300 }}>
            {summary || '无摘要'}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (date: string) => (
        <Text type="secondary">{dayjs(date).format('YYYY-MM-DD HH:mm:ss')}</Text>
      ),
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (date: string) => (
        <Text type="secondary">{dayjs(date).format('YYYY-MM-DD HH:mm:ss')}</Text>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/sessions/${record.id}`)}
          >
            查看
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div>
      {/* 页面说明 */}
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: '会话管理说明',
            children: (
              <PageInfo
                title="会话管理"
                description="会话（Session）是 Hermes Agent 与用户交互的完整对话记录。每个会话包含多条消息，记录了用户提问和 AI 回答的完整过程。会话数据存储在 SQLite 数据库中，支持搜索、查看详情等操作。"
                location="~/.hermes/state.db (sessions 表和 messages 表)"
                operations={[
                  '搜索会话：在搜索框输入关键词，可搜索会话名称或摘要',
                  '查看详情：点击"查看"按钮进入会话详情页，查看完整对话内容',
                  '刷新列表：点击"刷新"按钮重新加载最新会话数据',
                  '分页浏览：使用表格底部的分页控件浏览更多会话',
                ]}
                tips={[
                  '会话由 Hermes Agent CLI 自动创建和记录',
                  '会话详情页支持代码块语法高亮和 JSON 格式化',
                ]}
              />
            ),
          },
        ]}
        style={{ marginBottom: 16 }}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>
          会话管理
        </Title>
        <Space>
          <Input
            placeholder="搜索会话..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 250 }}
            allowClear
          />
          <Button onClick={() => loadSessions()}>刷新</Button>
        </Space>
      </div>

      <Card variant="borderless">
        {filteredSessions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <Text type="secondary">
              {sessions.length === 0 ? '暂无会话数据' : '没有找到匹配的会话'}
            </Text>
          </div>
        ) : (
          <Table
            columns={columns}
            dataSource={filteredSessions}
            rowKey="id"
            loading={isLoading}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条会话`,
            }}
          />
        )}
      </Card>
    </div>
  )
}
