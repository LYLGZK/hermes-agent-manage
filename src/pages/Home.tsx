import { useEffect } from 'react'
import { Card, Row, Col, Statistic, Tag, Typography, Space, Spin } from 'antd'
import {
  SettingOutlined,
  HistoryOutlined,
  DatabaseOutlined,
  BookOutlined,
  FileTextOutlined,
  RocketOutlined,
} from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import PageInfo from '../components/Layout/PageInfo'

const { Title, Text } = Typography

export default function Home() {
  const {
    hermesPath,
    sessions,
    memories,
    skills,
    logs,
    config,
    loadConfig,
    loadSessions,
    loadMemories,
    loadSkills,
    loadLogs,
    isLoading,
  } = useHermesStore()

  useEffect(() => {
    if (hermesPath) {
      loadConfig()
      loadSessions()
      loadMemories()
      loadSkills()
      loadLogs()
    }
  }, [hermesPath])

  if (!hermesPath) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Space direction="vertical" size="large">
          <RocketOutlined style={{ fontSize: 64, color: '#0ea5e9' }} />
          <Title level={2}>欢迎使用 Hermes Web Manager</Title>
          <Text type="secondary">
            请先在设置页面配置 Hermes Agent 的路径
          </Text>
        </Space>
      </div>
    )
  }

  if (isLoading && !config) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">正在加载 Hermes 数据...</Text>
        </div>
      </div>
    )
  }

  const stats = [
    {
      title: '会话数量',
      value: sessions.length,
      icon: <HistoryOutlined style={{ fontSize: 24, color: '#0ea5e9' }} />,
      color: '#0ea5e9',
    },
    {
      title: '记忆数量',
      value: memories.length,
      icon: <DatabaseOutlined style={{ fontSize: 24, color: '#22c55e' }} />,
      color: '#22c55e',
    },
    {
      title: '技能数量',
      value: skills.length,
      icon: <BookOutlined style={{ fontSize: 24, color: '#f59e0b' }} />,
      color: '#f59e0b',
    },
    {
      title: '日志数量',
      value: logs.length,
      icon: <FileTextOutlined style={{ fontSize: 24, color: '#ef4444' }} />,
      color: '#ef4444',
    },
  ]

  const modelInfo = config?.model || config?.provider?.model || '未配置'
  const terminalBackend = config?.terminal?.backend || 'local'

  return (
    <div>
      <PageInfo
        title="概览"
        description="Hermes Web Manager 首页，显示系统整体状态、统计数据和快速操作入口。"
        location="~/.hermes/"
        operations={[
          '查看会话、记忆、技能、日志的统计数据',
          '查看当前配置信息（模型、终端后端、记忆系统等）',
          '快速访问配置目录和最新会话'
        ]}
        tips={[
          '首次使用请先在"设置"页面配置 Hermes 路径',
          '统计数据会在页面加载时自动刷新',
          '点击左侧导航栏可以访问各功能模块'
        ]}
      />

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {stats.map((stat, index) => (
          <Col xs={24} sm={12} lg={6} key={index}>
            <Card>
              <Statistic
                title={stat.title}
                value={stat.value}
                prefix={stat.icon}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="当前配置" variant="borderless">
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <div>
                <Text type="secondary">模型: </Text>
                <Tag color="blue">{modelInfo}</Tag>
              </div>
              <div>
                <Text type="secondary">终端后端: </Text>
                <Tag color="green">{terminalBackend}</Tag>
              </div>
              <div>
                <Text type="secondary">记忆系统: </Text>
                <Tag color={config?.memory?.memory_enabled ? 'green' : 'default'}>
                  {config?.memory?.memory_enabled ? '已启用' : '已禁用'}
                </Tag>
              </div>
              <div>
                <Text type="secondary">上下文压缩: </Text>
                <Tag color={config?.compression?.enabled ? 'purple' : 'default'}>
                  {config?.compression?.enabled ? '已启用' : '已禁用'}
                </Tag>
              </div>
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="快速操作" variant="borderless">
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <div>
                <SettingOutlined style={{ marginRight: 8 }} />
                <Text>配置目录: {hermesPath}</Text>
              </div>
              {sessions.length > 0 && (
                <div>
                  <HistoryOutlined style={{ marginRight: 8 }} />
                  <Text>最新会话: {sessions[0]?.name}</Text>
                </div>
              )}
              {memories.length > 0 && (
                <div>
                  <DatabaseOutlined style={{ marginRight: 8 }} />
                  <Text>记忆文件: {memories.length} 个</Text>
                </div>
              )}
              {skills.length > 0 && (
                <div>
                  <BookOutlined style={{ marginRight: 8 }} />
                  <Text>已安装技能: {skills.length} 个</Text>
                </div>
              )}
            </Space>
          </Card>
        </Col>
      </Row>

      {logs.length > 0 && (
        <Card title="最近日志" variant="borderless" style={{ marginTop: 16 }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            {logs.slice(0, 5).map((log, index) => (
              <div key={index} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text code>{log.name}</Text>
                <Text type="secondary">{new Date(log.modifiedAt).toLocaleString()}</Text>
              </div>
            ))}
          </Space>
        </Card>
      )}
    </div>
  )
}
