import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Form,
  InputNumber,
  Popconfirm,
  message,
  Tooltip,
  Typography,
  Empty,
  Descriptions,
  Divider,
  Collapse,
  Alert,
  Select,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ApiOutlined,
  ReloadOutlined,
  SettingOutlined,
  KeyOutlined,
  StarOutlined,
  RocketOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useHermesStore } from '../stores/hermesStore'
import type { ChannelListResponse, Provider, ChannelConfig } from '../types'
import PageInfo from '../components/Layout/PageInfo'
import { createLogger } from '../utils/logger'

const log = createLogger('Channels')

const { Text, Paragraph } = Typography

const Channels: React.FC = () => {
  const [loading, setLoading] = useState(false)
  const [channelVisible, setChannelVisible] = useState(false)
  const [editingChannel, setEditingChannel] = useState<ChannelConfig | null>(null)
  const [channels, setChannels] = useState<ChannelConfig[]>([])
  const [defaultProvider, setDefaultProvider] = useState<string>('')
  const [defaultModel, setDefaultModel] = useState<string>('')
  const [supportedProviders, setSupportedProviders] = useState<Provider[]>([])
  const [envVars, setEnvVars] = useState<Record<string, string>>({})

  const [channelForm] = Form.useForm()
  const { hermesPath } = useHermesStore()

  const loadChannels = async () => {
    if (!window.electronAPI) {
      message.error('请使用 Electron 模式运行应用')
      return
    }
    setLoading(true)
    try {
      const result: ChannelListResponse = await (window.electronAPI as any).getChannels()
      if (result.success) {
        setChannels(result.channels || [])
        setDefaultProvider(result.defaultProvider)
        setDefaultModel(result.defaultModel)
        setSupportedProviders(result.supportedProviders || [])
        setEnvVars(result.envVars || {})
      }
    } catch (error) {
      log.error('Failed to load channels:', error)
      message.error(`加载渠道配置失败: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hermesPath) {
      loadChannels()
    }
  }, [hermesPath])

  // 创建/编辑 Provider
  const handleEdit = (channel?: ChannelConfig) => {
    setEditingChannel(channel || null)
    if (channel) {
      channelForm.setFieldsValue({
        id: channel.id,
        request_timeout_seconds: channel.request_timeout_seconds,
        stale_timeout_seconds: channel.stale_timeout_seconds,
      })
    } else {
      channelForm.resetFields()
    }
    setChannelVisible(true)
  }

  const handleSave = async () => {
    try {
      const values = await channelForm.validateFields()
      const channel: ChannelConfig = {
        id: values.id,
        name: values.id,
        provider: values.id,
        description: '',
        request_timeout_seconds: values.request_timeout_seconds,
        stale_timeout_seconds: values.stale_timeout_seconds,
        models: {},
        enabled: true,
      }

      const result = await (window.electronAPI as any).saveChannel(channel)
      if (result.success) {
        message.success(editingChannel ? 'Provider 配置已更新' : 'Provider 配置已创建')
        setChannelVisible(false)
        loadChannels()
      } else {
        message.error(result.error || '保存失败')
      }
    } catch (error) {
      log.error('表单验证失败:', error)
    }
  }

  const handleDelete = async (channelId: string) => {
    try {
      const result = await (window.electronAPI as any).deleteChannel(channelId)
      if (result.success) {
        message.success('Provider 配置已删除')
        loadChannels()
      } else {
        message.error(result.error || '删除失败')
      }
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleSetDefault = async (providerId: string) => {
    try {
      const result = await (window.electronAPI as any).setDefaultChannel(providerId)
      if (result.success) {
        message.success(`默认 Provider 已设置为 ${providerId}`)
        loadChannels()
      } else {
        message.error(result.error || '设置失败')
      }
    } catch (error) {
      message.error('设置默认 Provider 失败')
    }
  }

  // 获取 Provider 显示信息
  const getProviderDisplay = (providerId: string) => {
    const provider = supportedProviders.find(p => p.id === providerId)
    return provider ? `${provider.icon} ${provider.name}` : providerId
  }

  // 检查 Provider 是否已配置 API Key
  const hasApiKey = (providerId: string) => {
    const envKeyMap: Record<string, string> = {
      openrouter: 'OPENROUTER_API_KEY',
      anthropic: 'ANTHROPIC_API_KEY',
      openai: 'OPENAI_API_KEY',
      gemini: 'GOOGLE_API_KEY',
      deepseek: 'DEEPSEEK_API_KEY',
      zai: 'GLM_API_KEY',
      kimi: 'KIMI_API_KEY',
      minimax: 'MINIMAX_API_KEY',
      'minimax-cn': 'MINIMAX_CN_API_KEY',
      huggingface: 'HF_TOKEN',
      nvidia: 'NVIDIA_API_KEY',
      xiaomi: 'XIAOMI_API_KEY',
      ollama: 'OLLAMA_API_KEY',
      nous: 'NOUS_API_KEY',
      'nous-api': 'NOUS_API_KEY',
    }
    const envKey = envKeyMap[providerId]
    return envKey ? !!envVars[envKey] : false
  }

  const columns: ColumnsType<ChannelConfig> = [
    {
      title: 'Provider',
      dataIndex: 'name',
      key: 'name',
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Space>
            <Text strong style={{ fontSize: 14 }}>{getProviderDisplay(record.id)}</Text>
            {defaultProvider === record.id && (
              <Tag color="gold" icon={<StarOutlined />}>默认</Tag>
            )}
          </Space>
          <Text type="secondary" className="text-xs">{record.id}</Text>
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 100,
      render: (_, record) => {
        return (
          <Space>
            {hasApiKey(record.id) ? (
              <Tag color="success">已配置 Key</Tag>
            ) : (
              <Tag color="warning">未配置</Tag>
            )}
          </Space>
        )
      },
    },
    {
      title: '请求超时',
      dataIndex: 'request_timeout_seconds',
      key: 'request_timeout_seconds',
      width: 120,
      render: (val) => val ? `${val}s` : <Text type="secondary">默认</Text>,
    },
    {
      title: '陈旧超时',
      dataIndex: 'stale_timeout_seconds',
      key: 'stale_timeout_seconds',
      width: 120,
      render: (val) => val ? `${val}s` : <Text type="secondary">默认</Text>,
    },
    {
      title: '模型配置',
      dataIndex: 'models',
      key: 'models',
      render: (_, record) => {
        const modelCount = record.models ? Object.keys(record.models).length : 0
        return modelCount > 0 ? (
          <Tag color="blue">{modelCount} 个模型</Tag>
        ) : (
          <Text type="secondary">默认</Text>
        )
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Tooltip title="编辑配置">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          {defaultProvider !== record.id && (
            <Tooltip title="设为默认 Provider">
              <Button
                type="text"
                icon={<RocketOutlined />}
                onClick={() => handleSetDefault(record.id)}
              />
            </Tooltip>
          )}
          <Popconfirm
            title="确定删除此 Provider 配置？"
            description="仅删除超时配置，不会删除 API Key"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Tooltip title="删除配置">
              <Button type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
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
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: '渠道管理说明',
            children: (
              <PageInfo
                title="渠道管理"
                description="渠道管理用于配置 Hermes Agent 的 Provider 超时和高级设置。渠道是实际提供 AI 模型的服务配置，如 OpenRouter、Anthropic、DeepSeek 等。配置存储在 ~/.hermes/config.yaml 的 providers 部分。"
                location="~/.hermes/config.yaml → providers"
                operations={[
                  '配置 Provider 超时：为 Provider 设置请求超时和陈旧超时时间',
                  '设置默认 Provider：设置默认使用的 Provider',
                  '查看模型配置：为特定 Provider 的特定模型设置超时',
                  '删除配置：移除 Provider 的超时配置（API Key 不受影响）',
                ]}
                tips={[
                  'Provider 超时配置是可选的，不配置则使用默认值',
                  'API Key 需要通过模型管理页面或手动编辑 ~/.hermes/.env 配置',
                  '模型级别的超时会覆盖 Provider 级别的超时',
                  '凭证池策略在模型管理页面配置，用于多 API Key 轮换',
                ]}
              />
            ),
          },
        ]}
        style={{ marginBottom: 16 }}
      />

      {/* 当前默认 Provider */}
      <Card
        title={
          <Space>
            <RocketOutlined />
            <span>当前默认 Provider</span>
          </Space>
        }
      >
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="Provider">
            <Tag color="blue" style={{ fontSize: 14 }}>{getProviderDisplay(defaultProvider)}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="模型">
            <Text code>{defaultModel || '未设置'}</Text>
          </Descriptions.Item>
          <Descriptions.Item label="说明">
            <Text type="secondary">这是 Agent 推理时使用的默认模型，通过 hermes model 命令可切换</Text>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* Provider 列表 */}
      <Card
        title={
          <Space>
            <ApiOutlined />
            <span>Provider 配置列表</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadChannels} loading={loading}>
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => handleEdit()}>
              添加 Provider 配置
            </Button>
          </Space>
        }
      >
        {channels.length > 0 ? (
          <Table
            columns={columns}
            dataSource={channels}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10 }}
          />
        ) : (
          <Empty
            image={<ApiOutlined style={{ fontSize: 48, color: '#ccc' }} />}
            description="暂无 Provider 配置"
          >
            <Paragraph type="secondary">
              Provider 配置用于设置超时等高级选项。API Key 需单独配置。
            </Paragraph>
            <Button type="primary" onClick={() => handleEdit()}>
              添加第一个配置
            </Button>
          </Empty>
        )}
      </Card>

      {/* 支持的 Provider 列表 */}
      <Card
        title={
          <Space>
            <SettingOutlined />
            <span>支持的 Provider 列表</span>
          </Space>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
          {supportedProviders.map(provider => (
            <Card key={provider.id} size="small" variant="borderless" style={{ background: '#262626' }}>
              <Space direction="vertical" size={4} style={{ width: '100%' }}>
                <Space>
                  <span style={{ fontSize: 18 }}>{provider.icon}</span>
                  <Text strong>{provider.name}</Text>
                  {hasApiKey(provider.id) && (
                    <Tag color="success" icon={<KeyOutlined />}>已配置</Tag>
                  )}
                </Space>
                <Text type="secondary" className="text-xs">{provider.description}</Text>
              </Space>
            </Card>
          ))}
        </div>
      </Card>

      {/* 编辑 Provider Modal */}
      <Modal
        title={editingChannel ? '编辑 Provider 配置' : '添加 Provider 配置'}
        open={channelVisible}
        onOk={handleSave}
        onCancel={() => setChannelVisible(false)}
        width={500}
        okText="保存"
        cancelText="取消"
      >
        <Form form={channelForm} layout="vertical">
          {editingChannel ? (
            <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Provider">
                <Tag color="blue" style={{ fontSize: 14 }}>{getProviderDisplay(editingChannel.id)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="ID">{editingChannel.id}</Descriptions.Item>
              <Descriptions.Item label="API Key">
                {hasApiKey(editingChannel.id) ? (
                  <Tag color="success">已配置（通过 .env）</Tag>
                ) : (
                  <Tag color="warning">未配置</Tag>
                )}
              </Descriptions.Item>
            </Descriptions>
          ) : (
            <Alert
              message="选择要配置的 Provider"
              description="您需要先在模型管理页面设置主模型，才能在此处为其配置超时。"
              type="info"
              style={{ marginBottom: 16 }}
            />
          )}

          <Form.Item
            name="id"
            label="Provider ID"
            rules={[{ required: true, message: '请输入 Provider ID' }]}
            hidden={!!editingChannel}
          >
            <Select placeholder="选择 Provider">
              {supportedProviders.map(p => (
                <Select.Option key={p.id} value={p.id}>
                  {p.icon} {p.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Divider orientation="left">超时配置</Divider>

          <Form.Item
            name="request_timeout_seconds"
            label="请求超时（秒）"
            extra="单个请求的最大等待时间"
          >
            <InputNumber
              min={10}
              max={3600}
              placeholder="默认: 180"
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item
            name="stale_timeout_seconds"
            label="陈旧超时（秒）"
            extra="非流式请求超过此时间将被标记为陈旧"
          >
            <InputNumber
              min={30}
              max={7200}
              placeholder="默认: 300"
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Alert
            message="提示"
            description="模型级别的超时配置需要直接编辑 config.yaml 或通过 CLI 命令设置。"
            type="info"
            showIcon
          />
        </Form>
      </Modal>
    </div>
  )
}

export default Channels
