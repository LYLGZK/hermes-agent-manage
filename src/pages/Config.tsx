import { useEffect, useState } from 'react'
import {
  Card,
  Tabs,
  Form,
  Input,
  Switch,
  Select,
  InputNumber,
  Button,
  Space,
  Tag,
  Typography,
  message,
  Modal,
  Collapse,
} from 'antd'
import {
  SaveOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
} from '@ant-design/icons'
import type { TabsProps } from 'antd'
import { useHermesStore } from '../stores/hermesStore'
import type { HermesConfig, EnvVariable } from '../types'
import PageInfo from '../components/Layout/PageInfo'

const { Title, Text } = Typography

export default function ConfigPage() {
  const [form] = Form.useForm()
  const [envForm] = Form.useForm()
  const [activeTab, setActiveTab] = useState('main')
  const [showEnvModal, setShowEnvModal] = useState(false)
  const [editingEnv, setEditingEnv] = useState<EnvVariable | null>(null)
  const [maskedValues, setMaskedValues] = useState<Record<string, boolean>>({})

  const {
    hermesPath,
    config,
    envVariables,
    loadConfig,
    saveConfig,
    loadEnvVariables,
    saveEnvVariable,
    deleteEnvVariable,
    openInEditor,
    isLoading,
  } = useHermesStore()

  useEffect(() => {
    if (hermesPath) {
      loadConfig()
      loadEnvVariables()
    }
  }, [hermesPath])

  useEffect(() => {
    if (config) {
      form.setFieldsValue({
        model: config.model || config.provider?.model,
        terminalBackend: config.terminal?.backend,
        terminalTimeout: config.terminal?.timeout,
        memoryEnabled: config.memory?.memory_enabled,
        memoryCharLimit: config.memory?.memory_char_limit,
        compressionEnabled: config.compression?.enabled,
        compressionThreshold: config.compression?.threshold,
        displayPersonality: config.display?.personality,
        displayCompact: config.display?.compact,
        worktree: config.worktree,
        groupSessionsPerUser: config.group_sessions_per_user,
      })
    }
  }, [config])

  const handleSaveMainConfig = async () => {
    try {
      const values = form.getFieldsValue()
      const newConfig: HermesConfig = {
        ...config,
        model: values.model,
        terminal: {
          ...config?.terminal,
          backend: values.terminalBackend,
          timeout: values.terminalTimeout,
        },
        memory: {
          ...config?.memory,
          memory_enabled: values.memoryEnabled,
          memory_char_limit: values.memoryCharLimit,
        },
        compression: {
          ...config?.compression,
          enabled: values.compressionEnabled,
          threshold: values.compressionThreshold,
        },
        display: {
          ...config?.display,
          personality: values.displayPersonality,
          compact: values.displayCompact,
        },
        worktree: values.worktree,
        group_sessions_per_user: values.groupSessionsPerUser,
      }

      await saveConfig(newConfig)
      message.success('配置保存成功')
    } catch {
      message.error('配置保存失败')
    }
  }

  const handleSaveEnv = async (values: { key: string; value: string }) => {
    try {
      await saveEnvVariable(values.key, values.value)
      message.success('环境变量保存成功')
      setShowEnvModal(false)
      setEditingEnv(null)
      envForm.resetFields()
    } catch {
      message.error('环境变量保存失败')
    }
  }

  const handleDeleteEnv = async (key: string) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除环境变量 ${key} 吗？`,
      onOk: async () => {
        try {
          await deleteEnvVariable(key)
          message.success('环境变量已删除')
        } catch {
          message.error('删除失败')
        }
      },
    })
  }

  const handleOpenInEditor = async (filePath: string, fileName: string) => {
    Modal.confirm({
      title: '打开文件',
      content: `是否使用系统编辑器打开 ${fileName}？`,
      onOk: async () => {
        try {
          await openInEditor(filePath)
          message.success('已在编辑器中打开文件')
        } catch {
          message.error('打开文件失败')
        }
      },
    })
  }

  const toggleMasked = (key: string) => {
    setMaskedValues((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  const maskValue = (value: string, masked: boolean, key: string) => {
    if (!masked) return value
    if (!maskedValues[key]) return value.substring(0, 4) + '****' + value.substring(value.length - 4)
    return value
  }

  const configItems: TabsProps['items'] = [
    {
      key: 'main',
      label: '主配置',
      children: (
        <Form form={form} layout="vertical">
          <Card title="模型设置" variant="borderless">
            <Form.Item label="模型" name="model">
              <Input placeholder="例如: anthropic/claude-sonnet-4" />
            </Form.Item>
          </Card>

          <Card title="终端设置" variant="borderless" style={{ marginTop: 16 }}>
            <Form.Item label="后端" name="terminalBackend">
              <Select>
                <Select.Option value="local">本地 (local)</Select.Option>
                <Select.Option value="docker">Docker</Select.Option>
                <Select.Option value="ssh">SSH</Select.Option>
                <Select.Option value="modal">Modal</Select.Option>
                <Select.Option value="daytona">Daytona</Select.Option>
                <Select.Option value="singularity">Singularity</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item label="命令超时（秒）" name="terminalTimeout">
              <InputNumber min={10} max={600} />
            </Form.Item>
          </Card>

          <Card title="记忆设置" variant="borderless" style={{ marginTop: 16 }}>
            <Form.Item label="启用记忆系统" name="memoryEnabled" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item label="记忆字符限制" name="memoryCharLimit">
              <InputNumber min={1000} max={10000} step={100} />
            </Form.Item>
          </Card>

          <Card title="压缩设置" variant="borderless" style={{ marginTop: 16 }}>
            <Form.Item label="启用上下文压缩" name="compressionEnabled" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item label="压缩阈值" name="compressionThreshold">
              <InputNumber min={0.1} max={0.9} step={0.05} />
            </Form.Item>
          </Card>

          <Card title="显示设置" variant="borderless" style={{ marginTop: 16 }}>
            <Form.Item label="人格" name="displayPersonality">
              <Select allowClear>
                <Select.Option value="helpful">Helpful</Select.Option>
                <Select.Option value="kawaii">Kawaii</Select.Option>
                <Select.Option value="pirate">Pirate</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item label="紧凑输出" name="displayCompact" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Card>

          <Card title="高级设置" variant="borderless" style={{ marginTop: 16 }}>
            <Form.Item label="Git Worktree 隔离" name="worktree" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item label="群聊会话隔离" name="groupSessionsPerUser" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Card>

          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSaveMainConfig}
            loading={isLoading}
            style={{ marginTop: 16 }}
          >
            保存配置
          </Button>
        </Form>
      ),
    },
    {
      key: 'env',
      label: '环境变量',
      children: (
        <Card
          variant="borderless"
          extra={
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => {
                setEditingEnv(null)
                envForm.resetFields()
                setShowEnvModal(true)
              }}
            >
              添加变量
            </Button>
          }
        >
          {envVariables.length === 0 ? (
            <Text type="secondary">暂无环境变量</Text>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {envVariables.map((env) => (
                <Card
                  key={env.key}
                  size="small"
                  style={{ background: 'rgba(255,255,255,0.02)' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <Space>
                        <Tag icon={<LockOutlined />} color="blue">{env.key}</Tag>
                        <Text code style={{ maxWidth: 400, wordBreak: 'break-all' }}>
                          {maskValue(env.value, env.masked, env.key)}
                        </Text>
                        {env.masked && (
                          <Button
                            type="text"
                            size="small"
                            icon={maskedValues[env.key] ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                            onClick={() => toggleMasked(env.key)}
                          />
                        )}
                      </Space>
                    </div>
                    <Space>
                      <Button
                        size="small"
                        onClick={() => handleOpenInEditor(`${hermesPath}/.env`, '.env')}
                      >
                        编辑器打开
                      </Button>
                      <Button
                        size="small"
                        type="text"
                        onClick={() => {
                          setEditingEnv(env)
                          envForm.setFieldsValue({ key: env.key, value: env.value })
                          setShowEnvModal(true)
                        }}
                      >
                        编辑
                      </Button>
                      <Button
                        size="small"
                        type="text"
                        danger
                        onClick={() => handleDeleteEnv(env.key)}
                      >
                        删除
                      </Button>
                    </Space>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Card>
      ),
    },
    {
      key: 'files',
      label: '配置文件',
      children: (
        <Card variant="borderless">
          <Space direction="vertical" style={{ width: '100%' }}>
            <Card size="small" title="config.yaml">
              <Text type="secondary">{hermesPath}/config.yaml</Text>
              <Button
                style={{ marginLeft: 16 }}
                onClick={() => handleOpenInEditor(`${hermesPath}/config.yaml`, 'config.yaml')}
              >
                用记事本打开
              </Button>
            </Card>
            <Card size="small" title=".env">
              <Text type="secondary">{hermesPath}/.env</Text>
              <Button
                style={{ marginLeft: 16 }}
                onClick={() => handleOpenInEditor(`${hermesPath}/.env`, '.env')}
              >
                用记事本打开
              </Button>
            </Card>
            <Card size="small" title="SOUL.md">
              <Text type="secondary">{hermesPath}/SOUL.md</Text>
              <Button
                style={{ marginLeft: 16 }}
                onClick={() => handleOpenInEditor(`${hermesPath}/SOUL.md`, 'SOUL.md')}
              >
                用记事本打开
              </Button>
            </Card>
            <Card size="small" title="auth.json">
              <Text type="secondary">{hermesPath}/auth.json</Text>
              <Button
                style={{ marginLeft: 16 }}
                onClick={() => handleOpenInEditor(`${hermesPath}/auth.json`, 'auth.json')}
              >
                用记事本打开
              </Button>
            </Card>
          </Space>
        </Card>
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
            label: '配置管理说明',
            children: (
              <PageInfo
                title="配置管理"
                description="配置管理用于设置 Hermes Agent 的运行参数，包括模型选择、终端后端、记忆系统、压缩策略、显示选项等。配置以 YAML 格式存储在 config.yaml 文件中，环境变量存储在 .env 文件中。"
                location="~/.hermes/config.yaml 和 ~/.hermes/.env"
                operations={[
                  '主配置：设置模型、终端后端、记忆、压缩等核心参数',
                  '环境变量：管理 API Key、Token 等敏感信息，支持加密存储',
                  '文件管理：直接用编辑器打开 config.yaml、SOUL.md、auth.json 等文件',
                  '保存配置：修改后点击"保存配置"按钮生效',
                ]}
                tips={[
                  '环境变量中的敏感信息默认会进行脱敏显示',
                  '修改配置后需要重启 Hermes Agent 才能生效',
                  'config.yaml 支持 YAML 格式，包含完整的配置选项',
                ]}
              />
            ),
          },
        ]}
        style={{ marginBottom: 16 }}
      />

      <Title level={3}>配置管理</Title>

      <Tabs
        items={configItems}
        activeKey={activeTab}
        onChange={setActiveTab}
      />

      <Modal
        title={editingEnv ? '编辑环境变量' : '添加环境变量'}
        open={showEnvModal}
        onCancel={() => {
          setShowEnvModal(false)
          setEditingEnv(null)
          envForm.resetFields()
        }}
        onOk={() => envForm.submit()}
      >
        <Form
          form={envForm}
          layout="vertical"
          onFinish={handleSaveEnv}
          initialValues={editingEnv || {}}
        >
          <Form.Item
            label="变量名"
            name="key"
            rules={[{ required: true, message: '请输入变量名' }]}
          >
            <Input placeholder="例如: OPENAI_API_KEY" disabled={!!editingEnv} />
          </Form.Item>
          <Form.Item
            label="变量值"
            name="value"
            rules={[{ required: true, message: '请输入变量值' }]}
          >
            <Input.Password placeholder="请输入变量值" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
