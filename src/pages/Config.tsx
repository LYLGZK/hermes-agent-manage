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
  Tooltip,
  Segmented,
} from 'antd'
import {
  SaveOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
  FileTextOutlined,
  RightOutlined,
  ApartmentOutlined,
  CodeOutlined,
} from '@ant-design/icons'
import type { TabsProps } from 'antd'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import YAML from 'yaml'
import { useHermesStore } from '../stores/hermesStore'
import type { HermesConfig, EnvVariable } from '../types'
import PageInfo from '../components/Layout/PageInfo'
import MarkdownRenderer from '../components/Markdown/MarkdownRenderer'
import CollapsibleJsonView from '../components/CollapsibleJsonView'
import * as hermesService from '../utils/hermesService'

const { Title, Text } = Typography

export default function ConfigPage() {
  const [form] = Form.useForm()
  const [envForm] = Form.useForm()
  const [activeTab, setActiveTab] = useState('main')
  const [showEnvModal, setShowEnvModal] = useState(false)
  const [editingEnv, setEditingEnv] = useState<EnvVariable | null>(null)
  const [maskedValues, setMaskedValues] = useState<Record<string, boolean>>({})

  // 配置文件预览/编辑状态
  const [previewFile, setPreviewFile] = useState<{ name: string; path: string } | null>(null)
  const [fileContent, setFileContent] = useState('')
  const [editContent, setEditContent] = useState('')
  const [isEditMode, setIsEditMode] = useState(false)
  const [fileLoading, setFileLoading] = useState(false)
  const [fileSaving, setFileSaving] = useState(false)
  const [previewMode, setPreviewMode] = useState<'source' | 'tree'>('tree')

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

  // 点击配置文件热区，加载内容并弹出预览
  const handlePreviewFile = async (name: string, path: string) => {
    setPreviewFile({ name, path })
    setIsEditMode(false)
    setFileLoading(true)
    try {
      const content = await hermesService.readFile(path)
      setFileContent(content)
      setEditContent(content)
    } catch (err) {
      message.error('读取文件失败')
      setFileContent('')
      setEditContent('')
    } finally {
      setFileLoading(false)
    }
  }

  // 关闭预览Modal
  const handleClosePreview = () => {
    setPreviewFile(null)
    setFileContent('')
    setEditContent('')
    setIsEditMode(false)
    setPreviewMode('tree')
  }

  // 切换到编辑模式
  const handleEnterEdit = () => {
    setEditContent(fileContent)
    setIsEditMode(true)
  }

  // 取消编辑
  const handleCancelEdit = () => {
    setEditContent(fileContent)
    setIsEditMode(false)
  }

  // 保存编辑
  const handleSaveFile = async () => {
    if (!previewFile) return
    setFileSaving(true)
    try {
      await hermesService.writeFile(previewFile.path, editContent)
      setFileContent(editContent)
      setIsEditMode(false)
      message.success('文件保存成功')
    } catch {
      message.error('文件保存失败')
    } finally {
      setFileSaving(false)
    }
  }

  // 根据文件扩展名获取语法高亮语言
  const getFileLanguage = (fileName: string): string => {
    if (fileName.endsWith('.yaml') || fileName.endsWith('.yml')) return 'yaml'
    if (fileName.endsWith('.json')) return 'json'
    if (fileName.endsWith('.env')) return 'bash'
    if (fileName.endsWith('.md')) return 'markdown'
    if (fileName.endsWith('.toml')) return 'toml'
    if (fileName.endsWith('.py')) return 'python'
    return 'text'
  }

  // 判断当前文件是否支持折叠模式
  const isCollapsibleFile = (fileName: string): boolean => {
    const lang = getFileLanguage(fileName)
    return lang === 'json' || lang === 'yaml'
  }

  // 尝试将文件内容解析为结构化数据
  const parseStructuredContent = (fileName: string, content: string): unknown | null => {
    const lang = getFileLanguage(fileName)
    try {
      if (lang === 'json') return JSON.parse(content)
      if (lang === 'yaml') return YAML.parse(content)
    } catch {
      // 解析失败返回null
    }
    return null
  }

  // 根据文件格式渲染预览内容
  const renderFilePreview = () => {
    if (!previewFile) return null
    const lang = getFileLanguage(previewFile.name)

    // Markdown 文件使用 MarkdownRenderer
    if (lang === 'markdown') {
      return <MarkdownRenderer content={fileContent} />
    }

    // JSON/YAML 支持折叠树视图
    if ((lang === 'json' || lang === 'yaml') && previewMode === 'tree') {
      const parsed = parseStructuredContent(previewFile.name, fileContent)
      if (parsed !== null) {
        return <CollapsibleJsonView data={parsed} defaultExpandDepth={2} />
      }
      // 解析失败回退到源码模式
    }

    // JSON 文件自动格式化（源码模式）
    let displayContent = fileContent
    if (lang === 'json') {
      try {
        const parsed = JSON.parse(fileContent)
        displayContent = JSON.stringify(parsed, null, 2)
      } catch {
        // 解析失败就用原文
      }
    }

    // 其他格式 / 源码模式 用 SyntaxHighlighter
    return (
      <SyntaxHighlighter
        language={lang}
        style={oneDark}
        showLineNumbers
        lineNumberStyle={{ minWidth: '3em', paddingRight: '1em', color: '#858585', userSelect: 'none' }}
        customStyle={{
          background: '#1e1e1e',
          margin: 0,
          borderRadius: 8,
          maxHeight: '60vh',
          fontSize: '14px',
          fontFamily: '"Fira Code", "Consolas", "Monaco", monospace',
        }}
      >
        {displayContent}
      </SyntaxHighlighter>
    )
  }

  // 配置文件列表数据
  const configFiles = [
    { name: 'config.yaml', desc: '主配置文件，包含模型、终端、记忆、压缩等核心参数' },
    { name: '.env', desc: '环境变量文件，存储 API Key、Token 等敏感信息' },
    { name: 'SOUL.md', desc: '人格文件，定义 AI Agent 的性格和行为风格' },
    { name: 'auth.json', desc: '认证文件，存储第三方服务的认证信息' },
  ]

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
          <Space direction="vertical" style={{ width: '100%' }} size={12}>
            {configFiles.map((file) => {
              const filePath = `${hermesPath}/${file.name}`
              const lang = getFileLanguage(file.name)
              return (
                <Card
                  key={file.name}
                  hoverable
                  style={{
                    cursor: 'pointer',
                    transition: 'background 0.2s, box-shadow 0.2s',
                    borderLeft: `3px solid ${lang === 'yaml' ? '#f59e0b' : lang === 'json' ? '#3b82f6' : lang === 'markdown' ? '#10b981' : '#8b5cf6'}`,
                  }}
                  onClick={() => handlePreviewFile(file.name, filePath)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <Space>
                        <FileTextOutlined style={{ color: '#858585', fontSize: 18 }} />
                        <Text strong style={{ fontSize: 15 }}>{file.name}</Text>
                        <Tag color={lang === 'yaml' ? 'orange' : lang === 'json' ? 'blue' : lang === 'markdown' ? 'green' : 'purple'}>
                          {lang.toUpperCase()}
                        </Tag>
                      </Space>
                      <div style={{ marginTop: 4 }}>
                        <Text type="secondary" style={{ fontSize: 13 }}>{file.desc}</Text>
                      </div>
                      <div style={{ marginTop: 2 }}>
                        <Text code style={{ fontSize: 12, color: '#858585' }}>{filePath}</Text>
                      </div>
                    </div>
                    <Space>
                      <Tooltip title="用系统编辑器打开">
                        <Button
                          size="small"
                          onClick={(e) => { e.stopPropagation(); handleOpenInEditor(filePath, file.name) }}
                        >
                          编辑器打开
                        </Button>
                      </Tooltip>
                      <RightOutlined style={{ color: '#666', marginLeft: 4 }} />
                    </Space>
                  </div>
                </Card>
              )
            })}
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

      {/* 配置文件预览/编辑 Modal */}
      <Modal
        title={
          <Space>
            <FileTextOutlined />
            <span>{previewFile?.name || '文件预览'}</span>
            <Tag color={previewFile ? (getFileLanguage(previewFile.name) === 'yaml' ? 'orange' : getFileLanguage(previewFile.name) === 'json' ? 'blue' : getFileLanguage(previewFile.name) === 'markdown' ? 'green' : 'purple') : 'default'}>
              {previewFile ? getFileLanguage(previewFile.name).toUpperCase() : ''}
            </Tag>
            {isEditMode && <Tag color="red">编辑中</Tag>}
          </Space>
        }
        open={!!previewFile}
        onCancel={handleClosePreview}
        footer={null}
        width={800}
        destroyOnClose
      >
        {fileLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Text type="secondary">加载中...</Text>
          </div>
        ) : isEditMode ? (
          <div>
            <Input.TextArea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              style={{
                fontFamily: '"Fira Code", "Consolas", "Monaco", monospace',
                fontSize: 14,
                minHeight: 400,
                background: '#1e1e1e',
                color: '#d4d4d4',
                resize: 'vertical',
              }}
              rows={20}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <Button onClick={handleCancelEdit}>
                取消
              </Button>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={handleSaveFile}
                loading={fileSaving}
              >
                保存
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <div style={{ maxHeight: '60vh', overflow: 'auto' }}>
              {renderFilePreview()}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, borderTop: '1px solid #404040', paddingTop: 12 }}>
              {/* 左侧：模式切换（仅 JSON/YAML 支持） */}
              <div>
                {previewFile && isCollapsibleFile(previewFile.name) && (
                  <Segmented
                    value={previewMode}
                    onChange={(val) => setPreviewMode(val as 'source' | 'tree')}
                    options={[
                      { label: <span><ApartmentOutlined /> 折叠</span>, value: 'tree' },
                      { label: <span><CodeOutlined /> 源码</span>, value: 'source' },
                    ]}
                  />
                )}
              </div>
              {/* 右侧：操作按钮 */}
              <Space>
                <Button onClick={handleClosePreview}>
                  取消
                </Button>
                <Button
                  type="primary"
                  icon={<EditOutlined />}
                  onClick={handleEnterEdit}
                >
                  编辑
                </Button>
              </Space>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
