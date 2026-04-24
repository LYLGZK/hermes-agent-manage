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
  Select,
  InputNumber,
  message,
  Typography,
  Empty,
  Descriptions,
  Divider,
  Collapse,
} from 'antd'
import {
  EditOutlined,
  ReloadOutlined,
  EyeOutlined,
  KeyOutlined,
  SettingOutlined,
  ClockCircleOutlined,
  RocketOutlined,
  SearchOutlined,
  BlockOutlined,
  TeamOutlined,
  ExperimentOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { ModelListResponse, Provider, AuxiliaryModelType } from '../types'
import PageInfo from '../components/Layout/PageInfo'
import { createLogger } from '../utils/logger'

const log = createLogger('Models')

const { Text } = Typography

// 获取辅助模型类型的图标
const getAuxiliaryIcon = (typeId: string): React.ReactNode => {
  const icons: Record<string, React.ReactNode> = {
    vision: <EyeOutlined />,
    web_extract: <SearchOutlined />,
    approval: <BlockOutlined />,
    compression: <ExperimentOutlined />,
    session_search: <TeamOutlined />,
    skills_hub: <RocketOutlined />,
    mcp: <SettingOutlined />,
    flush_memories: <ThunderboltOutlined />,
  }
  return icons[typeId] || <SettingOutlined />
}

const Models: React.FC = () => {
  const [loading, setLoading] = useState(false)
  const [mainModelVisible, setMainModelVisible] = useState(false)
  const [auxiliaryModelVisible, setAuxiliaryModelVisible] = useState(false)
  const [apiKeyVisible, setApiKeyVisible] = useState(false)
  const [editingAuxType, setEditingAuxType] = useState<string | null>(null)

  const [mainModel, setMainModel] = useState<ModelListResponse['mainModel'] | null>(null)
  const [auxiliaryModels, setAuxiliaryModels] = useState<Record<string, ModelListResponse['auxiliaryModels'] extends Record<string, infer T> ? T : never>>({})
  const [providers, setProviders] = useState<Record<string, any>>({})
  const [supportedProviders, setSupportedProviders] = useState<Provider[]>([])
  const [auxiliaryModelTypes, setAuxiliaryModelTypes] = useState<AuxiliaryModelType[]>([])

  const [mainModelForm] = Form.useForm()
  const [auxiliaryModelForm] = Form.useForm()
  const [apiKeyForm] = Form.useForm()

  const loadModels = async () => {
    if (!window.electronAPI) {
      message.error('请使用 Electron 模式运行应用')
      return
    }
    setLoading(true)
    try {
      const result: ModelListResponse = await (window.electronAPI as any).getModels()
      if (result.success) {
        setMainModel(result.mainModel)
        setAuxiliaryModels(result.auxiliaryModels as any)
        setProviders(result.providers || {})
        setSupportedProviders(result.supportedProviders || [])
        setAuxiliaryModelTypes(result.auxiliaryModelTypes || [])
      }
    } catch (error) {
      log.error('Failed to load models:', error)
      message.error(`加载模型配置失败: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadModels()
  }, [])

  // 编辑主模型
  const handleEditMainModel = () => {
    if (!mainModel) return
    mainModelForm.setFieldsValue({
      provider: mainModel.provider,
      model: mainModel.model,
      base_url: mainModel.base_url,
    })
    setMainModelVisible(true)
  }

  const handleSaveMainModel = async () => {
    try {
      const values = await mainModelForm.validateFields()
      const result = await (window.electronAPI as any).saveMainModel(values)
      if (result.success) {
        message.success('主模型配置已保存')
        setMainModelVisible(false)
        loadModels()
      } else {
        message.error(result.error || '保存失败')
      }
    } catch (error) {
      log.error('表单验证失败:', error)
    }
  }

  // 编辑辅助模型
  const handleEditAuxiliaryModel = (typeId: string) => {
    setEditingAuxType(typeId)
    const config = auxiliaryModels[typeId]
    if (config) {
      auxiliaryModelForm.setFieldsValue({
        provider: config.provider,
        model: config.model,
        base_url: config.base_url,
        timeout: config.timeout,
      })
    } else {
      auxiliaryModelForm.resetFields()
      auxiliaryModelForm.setFieldsValue({
        provider: 'auto',
        timeout: 30,
      })
    }
    setAuxiliaryModelVisible(true)
  }

  const handleSaveAuxiliaryModel = async () => {
    if (!editingAuxType) return
    try {
      const values = await auxiliaryModelForm.validateFields()
      const result = await (window.electronAPI as any).saveAuxiliaryModel(editingAuxType, values)
      if (result.success) {
        message.success('辅助模型配置已保存')
        setAuxiliaryModelVisible(false)
        loadModels()
      } else {
        message.error(result.error || '保存失败')
      }
    } catch (error) {
      log.error('表单验证失败:', error)
    }
  }

  // 设置 API Key
  const handleSetApiKey = (provider: string) => {
    apiKeyForm.resetFields()
    apiKeyForm.setFieldsValue({ provider })
    setApiKeyVisible(true)
  }

  const handleSaveApiKey = async () => {
    try {
      const values = await apiKeyForm.validateFields()
      const result = await (window.electronAPI as any).saveApiKey(values.provider, values.api_key)
      if (result.success) {
        message.success('API Key 已保存到 ~/.hermes/.env')
        setApiKeyVisible(false)
        loadModels()
      } else {
        message.error(result.error || '保存失败')
      }
    } catch (error) {
      log.error('表单验证失败:', error)
    }
  }

  // 获取 Provider 显示信息
  const getProviderDisplay = (providerId: string) => {
    const provider = supportedProviders.find(p => p.id === providerId)
    return provider ? `${provider.icon} ${provider.name}` : providerId
  }

  // 辅助模型表格列
  const auxiliaryColumns: ColumnsType<AuxiliaryModelType> = [
    {
      title: '类型',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (name, record) => (
        <Space>
          <span style={{ fontSize: 16 }}>{getAuxiliaryIcon(record.id)}</span>
          <Space direction="vertical" size={0}>
            <Text strong>{name}</Text>
            <Text type="secondary" className="text-xs">{record.description}</Text>
          </Space>
        </Space>
      ),
    },
    {
      title: 'Provider',
      dataIndex: 'provider',
      key: 'provider',
      width: 150,
      render: (_, record) => {
        const config = auxiliaryModels[record.id]
        return <Tag>{getProviderDisplay(config?.provider || 'auto')}</Tag>
      },
    },
    {
      title: '模型',
      dataIndex: 'model',
      key: 'model',
      render: (_, record) => {
        const config = auxiliaryModels[record.id]
        return config?.model ? <Text code>{config.model}</Text> : <Text type="secondary">auto</Text>
      },
    },
    {
      title: 'Base URL',
      dataIndex: 'base_url',
      key: 'base_url',
      render: (_, record) => {
        const config = auxiliaryModels[record.id]
        return config?.base_url ? <Text code className="text-xs">{config.base_url}</Text> : '-'
      },
    },
    {
      title: '超时',
      dataIndex: 'timeout',
      key: 'timeout',
      width: 100,
      render: (_, record) => {
        const config = auxiliaryModels[record.id]
        return config?.timeout ? `${config.timeout}s` : '30s'
      },
    },
    {
      title: 'API Key',
      dataIndex: 'has_api_key',
      key: 'has_api_key',
      width: 100,
      render: (_, record) => {
        const config = auxiliaryModels[record.id]
        return config?.has_api_key ? (
          <Tag color="success">已配置</Tag>
        ) : (
          <Tag color="default">未配置</Tag>
        )
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEditAuxiliaryModel(record.id)}
          >
            配置
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: '模型管理说明',
            children: (
              <PageInfo
                title="模型管理"
                description="模型管理用于配置 Hermes Agent 的 AI 模型。配置存储在 ~/.hermes/config.yaml 中，API Key 保存到 ~/.hermes/.env。主模型用于核心推理，辅助模型用于视觉分析、网页提取、上下文压缩等特定任务。"
                location="~/.hermes/config.yaml"
                operations={[
                  '配置主模型：设置核心推理使用的模型和 Provider',
                  '配置辅助模型：为视觉分析、网页提取等任务设置专用模型',
                  '设置 API Key：为不同 Provider 配置 API 密钥',
                  '配置凭证池：设置多 API Key 的轮换策略',
                ]}
                tips={[
                  '主模型是 Agent 核心推理使用的模型，必需配置',
                  '辅助模型默认为 auto，会自动选择合适模型',
                  'API Key 建议通过 hermes setup 或此界面配置，避免明文存储',
                  '支持 OpenRouter、Anthropic、OpenAI、Gemini 等 14+ 种 Provider',
                ]}
              />
            ),
          },
        ]}
        style={{ marginBottom: 16 }}
      />

      {/* 主模型配置 */}
      <Card
        title={
          <Space>
            <RocketOutlined />
            <span>主模型配置</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadModels} loading={loading}>
              刷新
            </Button>
            <Button type="primary" icon={<EditOutlined />} onClick={handleEditMainModel}>
              编辑主模型
            </Button>
          </Space>
        }
      >
        {mainModel ? (
          <Descriptions column={{ xxl: 4, xl: 3, lg: 2, md: 1, sm: 1, xs: 1 }} bordered size="small">
            <Descriptions.Item label="Provider">
              <Tag color="blue">{getProviderDisplay(mainModel.provider)}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="模型">
              <Text code>{mainModel.model || '未设置'}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="Base URL">
              {mainModel.base_url ? <Text code className="text-xs">{mainModel.base_url}</Text> : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="API Key">
              {mainModel.has_api_key ? (
                <Tag color="success">已配置</Tag>
              ) : (
                <Space>
                  <Tag color="warning">未配置</Tag>
                  <Button size="small" icon={<KeyOutlined />} onClick={() => handleSetApiKey(mainModel.provider)}>
                    设置
                  </Button>
                </Space>
              )}
            </Descriptions.Item>
          </Descriptions>
        ) : (
          <Empty description="加载中..." />
        )}
      </Card>

      {/* 辅助模型配置 */}
      <Card
        title={
          <Space>
            <SettingOutlined />
            <span>辅助模型配置</span>
          </Space>
        }
      >
        <Table
          columns={auxiliaryColumns}
          dataSource={auxiliaryModelTypes}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      </Card>

      {/* Provider 超时配置 */}
      <Card
        title={
          <Space>
            <ClockCircleOutlined />
            <span>Provider 超时配置</span>
          </Space>
        }
      >
        {Object.keys(providers).length > 0 ? (
          <Descriptions column={{ xxl: 3, xl: 2, lg: 1, md: 1, sm: 1, xs: 1 }} bordered size="small">
            {Object.entries(providers).map(([providerId, config]: [string, any]) => (
              <Descriptions.Item key={providerId} label={getProviderDisplay(providerId)}>
                <Space direction="vertical" size={0}>
                  <Text type="secondary">
                    请求超时: {config.request_timeout_seconds ? `${config.request_timeout_seconds}s` : '默认'}
                  </Text>
                  <Text type="secondary">
                    陈旧超时: {config.stale_timeout_seconds ? `${config.stale_timeout_seconds}s` : '默认'}
                  </Text>
                </Space>
              </Descriptions.Item>
            ))}
          </Descriptions>
        ) : (
          <Empty description="暂无 Provider 超时配置" />
        )}
      </Card>

      {/* 编辑主模型 Modal */}
      <Modal
        title="编辑主模型配置"
        open={mainModelVisible}
        onOk={handleSaveMainModel}
        onCancel={() => setMainModelVisible(false)}
        width={600}
        okText="保存"
        cancelText="取消"
      >
        <Form form={mainModelForm} layout="vertical">
          <Divider orientation="left">基础配置</Divider>

          <Form.Item
            name="provider"
            label="Provider"
            rules={[{ required: true, message: '请选择 Provider' }]}
          >
            <Select placeholder="选择 Provider">
              {supportedProviders.map(p => (
                <Select.Option key={p.id} value={p.id}>
                  {p.icon} {p.name} - {p.description}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="model"
            label="模型"
            rules={[{ required: true, message: '请输入模型名称' }]}
            extra="输入模型 ID，如 anthropic/claude-sonnet-4"
          >
            <Input placeholder="例如: anthropic/claude-sonnet-4" />
          </Form.Item>

          <Form.Item
            name="base_url"
            label="Base URL"
            extra="留空使用 Provider 默认地址"
          >
            <Input placeholder="例如: https://openrouter.ai/api/v1" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 编辑辅助模型 Modal */}
      <Modal
        title={`配置 ${auxiliaryModelTypes.find(t => t.id === editingAuxType)?.name || editingAuxType}`}
        open={auxiliaryModelVisible}
        onOk={handleSaveAuxiliaryModel}
        onCancel={() => setAuxiliaryModelVisible(false)}
        width={600}
        okText="保存"
        cancelText="取消"
      >
        <Form form={auxiliaryModelForm} layout="vertical">
          <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
            <Descriptions.Item label="功能说明">
              {auxiliaryModelTypes.find(t => t.id === editingAuxType)?.description || '-'}
            </Descriptions.Item>
          </Descriptions>

          <Form.Item
            name="provider"
            label="Provider"
          >
            <Select placeholder="选择 Provider（auto 自动选择）">
              <Select.Option value="auto">🔄 auto - 自动选择</Select.Option>
              {supportedProviders.filter(p => p.id !== 'auto').map(p => (
                <Select.Option key={p.id} value={p.id}>
                  {p.icon} {p.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="model"
            label="模型"
            extra="留空使用 Provider 默认模型"
          >
            <Input placeholder="例如: google/gemini-2.5-flash" />
          </Form.Item>

          <Form.Item
            name="base_url"
            label="Base URL"
          >
            <Input placeholder="自定义 API 地址" />
          </Form.Item>

          <Form.Item
            name="timeout"
            label="超时时间（秒）"
          >
            <InputNumber min={5} max={3600} defaultValue={30} style={{ width: 200 }} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 设置 API Key Modal */}
      <Modal
        title="设置 API Key"
        open={apiKeyVisible}
        onOk={handleSaveApiKey}
        onCancel={() => setApiKeyVisible(false)}
        width={500}
        okText="保存"
        cancelText="取消"
      >
        <Form form={apiKeyForm} layout="vertical">
          <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
            <Descriptions.Item label="存储位置">
              <Text code>~/.hermes/.env</Text>
            </Descriptions.Item>
            <Descriptions.Item label="安全说明">
              API Key 将保存到 .env 文件，不会明文显示在配置中
            </Descriptions.Item>
          </Descriptions>

          <Form.Item name="provider" label="Provider" hidden>
            <Input />
          </Form.Item>

          <Form.Item
            name="api_key"
            label="API Key"
            rules={[{ required: true, message: '请输入 API Key' }]}
          >
            <Input.Password placeholder="输入 API Key" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default Models
