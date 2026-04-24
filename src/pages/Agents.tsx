import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Switch,
  Popconfirm,
  message,
  Tooltip,
  Typography,
  Empty,
  Descriptions,
  Divider,
  Collapse,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  RobotOutlined,
  ReloadOutlined,
  SettingOutlined,
  EyeOutlined,
  CopyOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { useHermesStore } from '../stores/hermesStore'
import type { Agent } from '../types'
import PageInfo from '../components/Layout/PageInfo'
import { createLogger } from '../utils/logger'

const log = createLogger('Agents')

dayjs.extend(relativeTime)

const { Text } = Typography
const { TextArea } = Input

const Agents: React.FC = () => {
  const [agents, setAgents] = useState<Agent[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null)
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null)
  const [form] = Form.useForm()
  const { hermesPath } = useHermesStore()

  const loadAgents = async () => {
    if (!window.electronAPI) {
      message.error('请使用 Electron 模式运行应用（npm run dev:electron）')
      return
    }
    setLoading(true)
    try {
      const result = await (window.electronAPI as any).getAgents()
      log.debug('getAgents result:', result)
      setAgents(Array.isArray(result) ? result : [])
    } catch (error) {
      log.error('Failed to load agents:', error)
      message.error(`加载 Agents 失败: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hermesPath) {
      loadAgents()
    }
  }, [hermesPath])

  const handleCreate = () => {
    setEditingAgent(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (agent: Agent) => {
    setEditingAgent(agent)
    form.setFieldsValue({
      ...agent.config,
      name: agent.name,
      description: agent.description,
      enabled: agent.enabled,
    })
    setModalVisible(true)
  }

  const handleView = (agent: Agent) => {
    setSelectedAgent(agent)
    setDetailVisible(true)
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      const agent: Agent = {
        id: editingAgent?.id || values.id || `agent-${Date.now()}`,
        name: values.name,
        description: values.description || '',
        enabled: values.enabled ?? true,
        config: {
          model: values.model,
          provider: values.provider,
          instructions: values.instructions,
          tools: values.tools,
          memory: values.memory,
        },
        createdAt: editingAgent?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      const result = await (window.electronAPI as any).saveAgent(agent)
      if (result.success) {
        message.success(editingAgent ? 'Agent 已更新' : 'Agent 已创建')
        setModalVisible(false)
        loadAgents()
      } else {
        message.error(result.error || '保存失败')
      }
    } catch (error) {
      log.error('表单验证失败:', error)
    }
  }

  const handleDelete = async (agentId: string) => {
    try {
      const result = await (window.electronAPI as any).deleteAgent(agentId)
      if (result.success) {
        message.success('Agent 已删除')
        loadAgents()
      } else {
        message.error(result.error || '删除失败')
      }
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleDuplicate = (agent: Agent) => {
    setEditingAgent(null)
    form.setFieldsValue({
      ...agent.config,
      name: `${agent.name} (副本)`,
      description: agent.description,
      enabled: true,
    })
    setEditingAgent({ ...agent, id: '', name: `${agent.name} (副本)` })
    setModalVisible(true)
  }

  const handleOpenConfig = async (agent: Agent) => {
    if (agent.configPath) {
      if (!window.electronAPI) {
        message.error('请使用 Electron 模式运行应用以使用此功能')
        return
      }
      await (window.electronAPI as any).openInEditor(agent.configPath)
    }
  }

  const columns: ColumnsType<Agent> = [
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'success' : 'default'}>
          {enabled ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: 'Agent 名称',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <Space direction="vertical" size={0}>
          <Space>
            <Text strong>{name}</Text>
            {record.isPreset && <Tag color="gold">预设</Tag>}
          </Space>
          {record.description && (
            <Text type="secondary" className="text-xs">
              {record.description}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: '模型',
      dataIndex: ['config', 'model'],
      key: 'model',
      width: 150,
      render: (model) =>
        model ? <Text code>{model}</Text> : <Text type="secondary">未设置</Text>,
    },
    {
      title: '提供商',
      dataIndex: ['config', 'provider'],
      key: 'provider',
      width: 120,
      render: (provider) =>
        provider ? <Tag>{provider}</Tag> : <Text type="secondary">未设置</Text>,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (date) => (date ? dayjs(date).fromNow() : '-'),
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Tooltip title="查看详情">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => handleView(record)}
            />
          </Tooltip>
          {!record.isPreset && (
            <>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                />
              </Tooltip>
              <Tooltip title="复制">
                <Button
                  type="text"
                  icon={<CopyOutlined />}
                  onClick={() => handleDuplicate(record)}
                />
              </Tooltip>
              {record.configPath && (
                <Tooltip title="用编辑器打开">
                  <Button
                    type="text"
                    icon={<SettingOutlined />}
                    onClick={() => handleOpenConfig(record)}
                  />
                </Tooltip>
              )}
              <Popconfirm
                title="确定删除此 Agent？"
                description="删除后可撤回"
                onConfirm={() => handleDelete(record.id)}
                okText="确定"
                cancelText="取消"
              >
                <Tooltip title="删除">
                  <Button type="text" danger icon={<DeleteOutlined />} />
                </Tooltip>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ]

  if (!hermesPath) {
    return (
      <Card>
        <Empty description="请先设置 Hermes 路径" />
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* 页面说明 */}
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: 'Agent 管理说明',
            children: (
              <PageInfo
                title="Agent 管理"
                description="Agent 是 Hermes 的核心组件，负责处理用户请求和执行任务。每个 Agent 可以有不同的配置，如模型选择、提供商、系统指令、工具权限等。预设 Agent 是系统内置的，不可删除；用户可以创建自定义 Agent 来满足特定需求。"
                location="~/.hermes/agents/ (每个 Agent 一个 JSON 配置文件)"
                operations={[
                  '创建 Agent：点击"创建 Agent"按钮新建自定义 Agent',
                  '查看详情：点击眼睛图标查看 Agent 的完整配置',
                  '编辑 Agent：点击编辑图标修改 Agent 配置（仅自定义 Agent）',
                  '复制 Agent：点击复制图标基于现有 Agent 创建新 Agent',
                  '删除 Agent：点击删除图标删除自定义 Agent（预设 Agent 不可删除）',
                ]}
                tips={[
                  '预设 Agent 是系统内置的，提供基础功能',
                  '自定义 Agent 可以指定特定的模型、指令和工具权限',
                  'Agent 配置存储在 JSON 文件中，可直接编辑',
                ]}
              />
            ),
          },
        ]}
        style={{ marginBottom: 16 }}
      />

      <Card
        title={
          <Space>
            <RobotOutlined />
            <span>Agent 管理</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadAgents} loading={loading}>
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              创建 Agent
            </Button>
          </Space>
        }
      >

        <Table
          columns={columns}
          dataSource={agents}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: (
              <Empty
                image={<RobotOutlined style={{ fontSize: 48, color: '#ccc' }} />}
                description="暂无 Agent"
              >
                <Button type="primary" onClick={handleCreate}>
                  创建第一个 Agent
                </Button>
              </Empty>
            ),
          }}
        />
      </Card>

      {/* 创建/编辑 Modal */}
      <Modal
        title={editingAgent ? '编辑 Agent' : '创建 Agent'}
        open={modalVisible}
        onOk={handleSave}
        onCancel={() => setModalVisible(false)}
        width={700}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical" initialValues={{ enabled: true }}>
          <Form.Item
            name="id"
            label="Agent ID"
            hidden={!!editingAgent}
            rules={[{ required: !editingAgent, message: '请输入 Agent ID' }]}
          >
            <Input placeholder="agent-id" disabled={!!editingAgent} />
          </Form.Item>

          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, message: '请输入名称' }]}
          >
            <Input placeholder="Agent 名称" />
          </Form.Item>

          <Form.Item name="description" label="描述">
            <Input.TextArea placeholder="Agent 描述（可选）" rows={2} />
          </Form.Item>

          <Divider orientation="left">模型配置</Divider>

          <Space style={{ width: '100%' }}>
            <Form.Item name="provider" label="提供商">
              <Input placeholder="openai / anthropic / 自定义" style={{ width: 200 }} />
            </Form.Item>

            <Form.Item name="model" label="模型">
              <Input placeholder="gpt-4 / claude-3-opus" style={{ width: 200 }} />
            </Form.Item>
          </Space>

          <Divider orientation="left">行为配置</Divider>

          <Form.Item name="instructions" label="系统指令">
            <TextArea
              placeholder="定义 Agent 的行为和角色..."
              rows={4}
            />
          </Form.Item>

          <Form.Item name="tools" label="可用工具">
            <Input placeholder="工具1, 工具2, ..." />
          </Form.Item>

          <Form.Item name="memory" label="记忆功能" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>

          <Form.Item name="enabled" label="启用状态" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 详情 Modal */}
      <Modal
        title="Agent 详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>,
          !selectedAgent?.isPreset && (
            <Button
              key="edit"
              type="primary"
              onClick={() => {
                setDetailVisible(false)
                if (selectedAgent) handleEdit(selectedAgent)
              }}
            >
              编辑
            </Button>
          ),
        ]}
        width={600}
      >
        {selectedAgent && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="名称">{selectedAgent.name}</Descriptions.Item>
            <Descriptions.Item label="ID">{selectedAgent.id}</Descriptions.Item>
            <Descriptions.Item label="描述">
              {selectedAgent.description || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={selectedAgent.enabled ? 'success' : 'default'}>
                {selectedAgent.enabled ? '启用' : '禁用'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="类型">
              {selectedAgent.isPreset ? (
                <Tag color="gold">预设 Agent</Tag>
              ) : (
                <Tag>自定义 Agent</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="模型">
              {selectedAgent.config?.model || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="提供商">
              {selectedAgent.config?.provider || '-'}
            </Descriptions.Item>
            {selectedAgent.configPath && (
              <Descriptions.Item label="配置文件">
                <Text code className="text-xs">
                  {selectedAgent.configPath}
                </Text>
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  )
}

export default Agents
