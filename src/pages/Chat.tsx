import React, { useState, useEffect, useRef } from 'react'
import {
  Card,
  Input,
  Button,
  Space,
  Spin,
  Typography,
  Empty,
  Tooltip,
} from 'antd'
import {
  SendOutlined,
  RobotOutlined,
  UserOutlined,
  ClearOutlined,
  LoadingOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import { createLogger } from '../utils/logger'

const log = createLogger('Chat')

const { Text } = Typography
const { TextArea } = Input

interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  isCommand?: boolean
}

interface Command {
  name: string
  description: string
  aliases?: string[]
  argsHint?: string
  category: string
  cliOnly?: boolean
}

const Chat: React.FC = () => {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [defaultModel, setDefaultModel] = useState<string>('')
  const [commands, setCommands] = useState<Command[]>([])
  const [showCommandHint, setShowCommandHint] = useState(false)
  const [matchedCommands, setMatchedCommands] = useState<Command[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { hermesPath } = useHermesStore()

  // 加载默认模型
  useEffect(() => {
    log.info("开始加载默认模型")
    const loadDefaultModel = async () => {
      if (!window.electronAPI) return
      try {
        const result: any = await (window.electronAPI as any).getModels()
        log.info("获取到的默认模型的结果是：", result)
        if (result.success && result.mainModel?.model) {
          setDefaultModel(result.mainModel.model)
        }
      } catch (error) {
        log.error('Failed to load default model:', error)
      }
    }
    loadDefaultModel()
  }, [hermesPath])

  // 加载命令列表
  useEffect(() => {
    const loadCommands = async () => {
      if (!window.electronAPI) return
      try {
        const result: any = await (window.electronAPI as any).getCommands()
        if (result.success && result.commands) {
          setCommands(result.commands)
        }
      } catch (error) {
        log.error('Failed to load commands:', error)
      }
    }
    loadCommands()
  }, [hermesPath])

  // 滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // 检测命令输入并显示提示
  useEffect(() => {
    if (input.startsWith('/') && input.length > 0) {
      const query = input.toLowerCase()
      const matched = commands.filter(cmd =>
        cmd.name.toLowerCase().startsWith(query) ||
        (cmd.aliases && cmd.aliases.some(a => a.toLowerCase().startsWith(query)))
      )
      setMatchedCommands(matched.slice(0, 5))
      setShowCommandHint(matched.length > 0)
    } else {
      setShowCommandHint(false)
      setMatchedCommands([])
    }
  }, [input, commands])

  // 执行前端命令（不需要后端）
  const executeLocalCommand = (cmd: string): { success: boolean; response: string } | null => {
    const parts = cmd.slice(1).split(/\s+/)
    const command = parts[0].toLowerCase()
    const args = parts.slice(1)

    switch (command) {
      case 'new':
      case 'reset':
        setMessages([])
        return { success: true, response: '✅ 已开始新会话，对话历史已清空' }

      case 'clear':
        setMessages([])
        return { success: true, response: '✅ 对话已清空' }

      case 'help':
        const helpText = `📖 Hermes 命令帮助

【会话命令】
  /new, /reset     - 开始新会话，清空对话历史
  /clear           - 清空当前对话
  /status          - 显示当前会话状态

【模型命令】
  /model           - 显示当前模型
  /model <名称>    - 切换模型

【其他命令】
  /help            - 显示此帮助信息
  /version         - 显示版本信息
  /yolo            - 切换 YOLO 模式

💡 提示: 输入 / 可以看到命令自动补全`
        return { success: true, response: helpText }

      case 'version':
        return { success: true, response: 'Hermes Agent Frontend v1.0.0\n后端版本请查看 Hermes CLI' }

      case 'model':
        if (args.length === 0) {
          return { success: true, response: `当前模型: ${defaultModel || '未设置'}` }
        }
        // 切换模型的命令需要后端支持，返回提示
        return { success: true, response: `⚠️ 切换模型功能需要后端支持\n请在 config.yaml 中修改 model.default 配置` }

      case 'status':
        return { success: true, response: `📊 当前状态\n模型: ${defaultModel || '未设置'}\n消息数: ${messages.length}` }

      case 'yolo':
        return { success: true, response: '⚠️ YOLO 模式切换需要后端支持' }

      default:
        return null // 未知命令，交给后端处理
    }
  }

  // 发送消息
  const handleSend = async () => {
    if (!input.trim()) return

    const trimmedInput = input.trim()
    const isCommand = trimmedInput.startsWith('/')

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmedInput,
      timestamp: new Date(),
      isCommand,
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setShowCommandHint(false)

    // 先尝试前端处理命令
    if (isCommand) {
      const localResult = executeLocalCommand(trimmedInput)
      if (localResult) {
        const responseMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: localResult.response,
          timestamp: new Date(),
          isCommand: true,
        }
        setMessages(prev => [...prev, responseMessage])
        return
      }

      // 未知命令，显示提示
      const unknownMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `❌ 未知命令: ${trimmedInput}\n输入 /help 查看可用命令`,
        timestamp: new Date(),
        isCommand: true,
      }
      setMessages(prev => [...prev, unknownMessage])
      return
    }

    // 发送聊天消息
    setLoading(true)
    try {
      if (!window.electronAPI) {
        throw new Error('Electron API 不可用')
      }

      const result: any = await (window.electronAPI as any).sendChatMessage({
        message: trimmedInput,
        model: defaultModel,
      })

      if (result.success) {
        const responseMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: result.response || '操作成功',
          timestamp: new Date(),
        }
        setMessages(prev => [...prev, responseMessage])
      } else {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `错误: ${result.error || '请求失败'}`,
          timestamp: new Date(),
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      log.error('Send message error:', error)
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `错误: ${error instanceof Error ? error.message : '网络请求失败'}`,
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  // 清空对话
  const handleClear = () => {
    setMessages([])
  }

  // 处理回车发送
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  // 选择命令提示
  const selectCommand = (cmd: Command) => {
    setInput(cmd.name + (cmd.argsHint ? ' ' : ''))
    setShowCommandHint(false)
  }

  if (!hermesPath) {
    return (
      <Card>
        <Empty description="请先设置 Hermes 路径" />
      </Card>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* 顶部工具栏 */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space>
          <RobotOutlined />
          <Text type="secondary">
            {defaultModel ? `当前模型: ${defaultModel}` : '加载模型配置中...'}
          </Text>
          <Tooltip title="输入 / 开头可执行 Hermes 命令，如 /help、/status、/model 等">
            <QuestionCircleOutlined style={{ color: '#1890ff' }} />
          </Tooltip>
          <Button
            icon={<ClearOutlined />}
            onClick={handleClear}
            disabled={messages.length === 0}
            size="small"
          >
            清空对话
          </Button>
        </Space>
      </Card>

      {/* 消息区域 */}
      <Card
        style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
        styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' } }}
      >
        {/* 消息列表 */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '0 0 16px 0',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {messages.length === 0 && (
            <div style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 8,
              color: '#666',
            }}>
              <RobotOutlined style={{ fontSize: 48 }} />
              <Text type="secondary">开始一段对话吧</Text>
              <Text type="secondary" className="text-xs">
                输入 / 执行命令，如 /help 查看所有命令
              </Text>
              <Text type="secondary" className="text-xs">
                使用 Shift+Enter 换行，Enter 发送
              </Text>
            </div>
          )}

          {messages.map(msg => (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
                justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
              }}
            >
              {msg.role === 'assistant' && (
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: msg.isCommand ? '#722ed1' : '#1890ff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: 18,
                    flexShrink: 0,
                  }}
                >
                  {msg.isCommand ? '>' : <RobotOutlined />}
                </div>
              )}

              <div
                style={{
                  maxWidth: '70%',
                  padding: '12px 16px',
                  borderRadius: 12,
                  background: msg.role === 'user'
                    ? (msg.isCommand ? '#722ed1' : '#1890ff')
                    : '#2a2a2a',
                  color: msg.role === 'user' ? '#fff' : '#e0e0e0',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {msg.content}
              </div>

              {msg.role === 'user' && (
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: '#52c41a',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: 18,
                    flexShrink: 0,
                  }}
                >
                  <UserOutlined />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: '#1890ff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 18,
                }}
              >
                <RobotOutlined />
              </div>
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 12,
                  background: '#2a2a2a',
                  color: '#e0e0e0',
                }}
              >
                <Spin indicator={<LoadingOutlined style={{ fontSize: 16, color: '#1890ff' }} spin />} />
                <span style={{ marginLeft: 8 }}>处理中...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 命令提示 */}
        {showCommandHint && matchedCommands.length > 0 && (
          <div
            style={{
              borderTop: '1px solid #333',
              padding: '8px 0',
              marginBottom: 8,
            }}
          >
            {matchedCommands.map(cmd => (
              <div
                key={cmd.name}
                onClick={() => selectCommand(cmd)}
                style={{
                  padding: '4px 12px',
                  cursor: 'pointer',
                  borderRadius: 4,
                  marginBottom: 4,
                  background: '#1a1a1a',
                }}
              >
                <Text strong style={{ color: '#722ed1' }}>{cmd.name}</Text>
                {cmd.argsHint && <Text type="secondary"> {cmd.argsHint}</Text>}
                <Text type="secondary" style={{ marginLeft: 8 }}>- {cmd.description}</Text>
              </div>
            ))}
          </div>
        )}

        {/* 输入区域 */}
        <div
          style={{
            borderTop: '1px solid #333',
            paddingTop: 16,
          }}
        >
          <Space.Compact style={{ width: '100%' }}>
            <TextArea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="输入问题或 /命令 (如 /help 查看命令列表)"
              autoSize={{ minRows: 2, maxRows: 6 }}
              style={{ flex: 1 }}
              disabled={loading}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSend}
              loading={loading}
              style={{ height: 'auto', minHeight: 60 }}
            >
              发送
            </Button>
          </Space.Compact>
        </div>
      </Card>
    </div>
  )
}

export default Chat
