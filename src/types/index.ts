// Hermes 配置类型
export interface HermesConfig {
  model?: string
  provider?: {
    name?: string
    model?: string
    base_url?: string
    api_key?: string
  }
  terminal?: {
    backend?: string
    cwd?: string
    timeout?: number
    env_passthrough?: string[]
    docker_image?: string
    docker_mount_cwd_to_workspace?: boolean
    docker_forward_env?: string[]
    docker_volumes?: string[]
    container_cpu?: number
    container_memory?: number
    container_disk?: number
    container_persistent?: boolean
    [key: string]: unknown
  }
  memory?: {
    memory_enabled?: boolean
    user_profile_enabled?: boolean
    memory_char_limit?: number
    user_char_limit?: number
    [key: string]: unknown
  }
  compression?: {
    enabled?: boolean
    threshold?: number
    target_ratio?: number
    protect_last_n?: number
    summary_model?: string
    summary_provider?: string
    summary_base_url?: string
    [key: string]: unknown
  }
  context?: {
    engine?: string
    [key: string]: unknown
  }
  display?: {
    tool_progress?: string
    tool_progress_command?: boolean
    tool_progress_overrides?: Record<string, unknown>
    skin?: string
    personality?: string
    compact?: boolean
    resume_display?: string
    bell_on_complete?: boolean
    show_reasoning?: boolean
    streaming?: boolean
    show_cost?: boolean
    tool_preview_length?: number
    [key: string]: unknown
  }
  auxiliary?: {
    vision?: {
      provider?: string
      model?: string
      base_url?: string
      api_key?: string
      timeout?: number
      download_timeout?: number
      [key: string]: unknown
    }
    web_extract?: {
      provider?: string
      model?: string
      base_url?: string
      api_key?: string
      timeout?: number
      [key: string]: unknown
    }
    [key: string]: unknown
  }
  tts?: {
    provider?: string
    edge?: {
      voice?: string
    }
    elevenlabs?: {
      voice_id?: string
      model_id?: string
    }
    openai?: {
      model?: string
      voice?: string
      base_url?: string
    }
    [key: string]: unknown
  }
  web?: {
    backend?: string
    [key: string]: unknown
  }
  browser?: {
    inactivity_timeout?: number
    command_timeout?: number
    record_sessions?: boolean
    [key: string]: unknown
  }
  security?: {
    redact_secrets?: boolean
    tirith_enabled?: boolean
    tirith_path?: string
    tirith_timeout?: number
    tirith_fail_open?: boolean
    website_blocklist?: {
      enabled?: boolean
      domains?: string[]
      shared_files?: string[]
    }
    [key: string]: unknown
  }
  approvals?: {
    mode?: string
    [key: string]: unknown
  }
  checkpoints?: {
    enabled?: boolean
    max_snapshots?: number
    [key: string]: unknown
  }
  worktree?: boolean
  group_sessions_per_user?: boolean
  file_read_max_chars?: number
  [key: string]: unknown
}

// 环境变量类型
export interface EnvVariable {
  key: string
  value: string
  masked: boolean
}

// Session 类型
export interface Session {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  summary?: string
  content?: string
  messages?: SessionMessage[]
  metadata?: Record<string, unknown>
}

export interface SessionMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  metadata?: Record<string, unknown>
}

// 记忆类型
export interface Memory {
  id: string
  type: 'MEMORY' | 'USER'
  name: string
  path?: string
  content?: string
  size?: number
  createdAt: string
  updatedAt: string
}

// 技能类型
export interface Skill {
  id: string
  name: string
  description: string
  path: string
  enabled: boolean
  createdAt: string
  category?: string
}

// 技能详情类型
export interface SkillDetail {
  id: string
  name: string
  description: string
  path: string
  enabled: boolean
  createdAt: string
  category?: string
  skillMdContent: string
  linkedFiles: SkillLinkedFile[]
  mcpServers: string[]       // 该技能引用的 MCP server 名称列表（从 SKILL.md 解析）
}

// 技能关联文件
export interface SkillLinkedFile {
  name: string
  path: string
  type: 'references' | 'templates' | 'scripts' | 'assets' | 'other'
  size: number
  modifiedAt: string
  content?: string
}

// MCP Server 信息
export interface McpServerInfo {
  name: string               // MCP server 名称（如 time, filesystem, github）
  transport: 'stdio' | 'http' // 传输类型
  command?: string            // stdio 传输的命令
  args?: string[]             // stdio 传输的参数
  url?: string                // http 传输的 URL
  enabled: boolean            // 是否已配置/启用
  tools: McpToolInfo[]        // 该 server 提供的工具列表
}

// MCP 工具信息
export interface McpToolInfo {
  name: string                // 工具全名（如 mcp_time_get_current_time）
  description: string         // 工具描述
  serverName: string          // 所属 MCP server 名称
  toolName: string            // 工具短名（如 get_current_time）
  enabled: boolean            // 是否启用
  parameters?: Array<{        // 工具参数
    name: string
    type: string
    description: string
    required: boolean
    default?: any
  }>
}

// 日志类型
export interface LogFile {
  name: string
  path: string
  size: number
  modifiedAt: string
}

export interface LogEntry {
  timestamp: string
  level: 'INFO' | 'WARN' | 'ERROR'
  message: string
  details?: string
}

// 文件信息
export interface FileInfo {
  name: string
  path: string
  isDirectory: boolean
  size: number
  modifiedAt: string
}

// Hermes 状态
export interface HermesState {
  hermesPath: string
  config: HermesConfig | null
  envVariables: EnvVariable[]
  sessions: Session[]
  currentSession: Session | null
  memories: Memory[]
  skills: Skill[]
  currentSkillDetail: SkillDetail | null
  mcpServers: McpServerInfo[]
  plugins: Plugin[]
  tools: Tool[]
  logs: LogFile[]
  isLoading: boolean
  error: string | null
}

// ============== 新增类型 ==============

// 定时任务类型
export interface ScheduledTask {
  id: string
  name: string
  description?: string
  type: 'cron' | 'automation' | 'workflow'
  schedule: string // cron 表达式或描述
  enabled: boolean
  command?: string
  script?: string
  path?: string
  timeout?: number
  retry?: number
  skills?: string[]
  model?: string | null
  provider?: string | null
  state?: string
  createdAt?: string
  updatedAt?: string
  lastRun?: string | null
  nextRun?: string | null
  lastStatus?: string | null
  lastError?: string | null
  repeat?: { times: number | null; completed: number }
  deliver?: string
  pausedAt?: string | null
  pausedReason?: string | null
  status?: 'idle' | 'running' | 'error' | 'disabled' | 'scheduled' | 'paused'
}

// 插件类型
export interface Plugin {
  name: string
  version: string
  description: string
  source: string          // 'user', 'project', 'entrypoint', 'git', 'local'
  enabled: boolean
  path: string            // 插件目录路径
  tools: number           // 注册的工具数
  hooks: number           // 注册的钩子数
  commands: number        // 注册的命令数
  error?: string | null   // 加载错误信息
  providesTools?: string[]  // plugin.yaml 中声明的工具列表
  providesHooks?: string[]  // plugin.yaml 中声明的钩子列表
  author?: string
  requiresEnv?: string[]   // 需要的环境变量
}

// Agent 类型
export interface Agent {
  id: string
  name: string
  description: string
  enabled: boolean
  isPreset?: boolean
  path?: string
  configPath?: string
  config?: {
    model?: string
    provider?: string
    instructions?: string
    tools?: string[]
    memory?: boolean
    [key: string]: unknown
  }
  createdAt?: string
  updatedAt?: string
}

// 操作日志类型
export interface OperationLog {
  id: string
  timestamp: string
  user: string
  actionType: 'create' | 'update' | 'delete'
  targetType: 'config' | 'env' | 'session' | 'memory' | 'agent' | 'scheduled_task' | 'skill' | 'other'
  targetId: string | null
  targetName: string | null
  beforeValue: unknown | null
  afterValue: unknown | null
  details: string | null
  status: 'success' | 'failed'
  rollbackAvailable: boolean
}

// 回滚结果
export interface RollbackResult {
  success: boolean
  logId: string
  action: 'create' | 'update' | 'delete'
  reverted: boolean
  message: string
}

// 操作日志筛选条件
export interface OperationLogFilters {
  actionType?: string
  targetType?: string
  startDate?: string
  endDate?: string
  limit?: number
  user?: string
}

// ============== 检查点类型 ==============

// 检查点类型
export interface Checkpoint {
  id: string                     // 唯一标识
  name: string                   // 检查点名称
  sessionId?: string             // 关联的会话 ID
  sessionName?: string           // 关联的会话名称
  description?: string           // 描述
  path: string                   // 检查点目录路径
  snapshotPath?: string          // 快照文件路径
  size: number                   // 大小（字节）
  fileCount?: number             // 包含文件数
  status: 'active' | 'restored' | 'corrupted'  // 状态
  createdAt: string              // 创建时间
  updatedAt?: string             // 更新时间
}

// ============== 工具管理类型 ==============

// 工具类型
export interface Tool {
  name: string               // 工具名称
  description: string        // 工具描述
  version: string            // 版本
  source: string             // 来源: 'plugin', 'skill', 'builtin', 'mcp', 'custom'
  enabled: boolean           // 是否启用
  path: string               // 工具文件路径
  pluginName?: string        // 所属插件名称
  category?: string          // 工具分类
  parameters?: ToolParameter[]  // 工具参数
  error?: string | null      // 加载错误
  createdAt?: string         // 创建时间
  updatedAt?: string         // 更新时间
}

// 工具参数
export interface ToolParameter {
  name: string
  type: string
  description?: string
  required?: boolean
  default?: string
}

// ============== 模型和渠道类型 ==============

// Provider 信息
export interface Provider {
  id: string
  name: string
  icon: string
  description: string
}

// 辅助模型类型信息
export interface AuxiliaryModelType {
  id: string
  name: string
  description: string
  icon: string
}

// 主模型配置
export interface MainModelConfig {
  provider: string
  model: string
  base_url: string
  api_key: string
  has_api_key: boolean
}

// 辅助模型配置
export interface AuxiliaryModelConfig {
  provider: string
  model: string
  base_url: string
  api_key: string
  has_api_key: boolean
  timeout: number | null
}

// Provider 超时配置
export interface ProviderTimeoutConfig {
  request_timeout_seconds?: number
  stale_timeout_seconds?: number
  models?: Record<string, {
    timeout_seconds?: number
    stale_timeout_seconds?: number
  }>
}

// 模型列表响应（基于 Hermes config.yaml）
export interface ModelListResponse {
  success: boolean
  mainModel: MainModelConfig
  auxiliaryModels: Record<string, AuxiliaryModelConfig>
  providers: Record<string, ProviderTimeoutConfig>
  credentialPools: Record<string, string>
  supportedProviders: Provider[]
  auxiliaryModelTypes: AuxiliaryModelType[]
  envVars: Record<string, string>
}

// 渠道/Provider 类型
export interface ChannelConfig {
  id: string                    // Provider ID
  name: string                  // Provider 名称
  provider: string              // Provider ID
  description: string           // 描述
  request_timeout_seconds?: number | null
  stale_timeout_seconds?: number | null
  models?: Record<string, {
    timeout_seconds?: number
    stale_timeout_seconds?: number
  }>
  enabled: boolean              // 是否启用
}

// 渠道列表响应
export interface ChannelListResponse {
  success: boolean
  channels: ChannelConfig[]
  defaultProvider: string
  defaultModel: string
  supportedProviders: Provider[]
  envVars: Record<string, string>
}

// 提供商预设类型
export interface ProviderPreset {
  id: string
  name: string
  provider: string
  baseUrl?: string
  description?: string
  models?: string[]
  supportsVision?: boolean
  supportsStreaming?: boolean
  supportsTools?: boolean
}

// 预设提供商列表
export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    provider: 'openrouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    description: 'OpenRouter - 多模型聚合平台',
    models: ['anthropic/claude-sonnet-4', 'anthropic/claude-opus-4', 'openai/gpt-4o', 'openai/gpt-4-turbo'],
    supportsVision: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  {
    id: 'openai',
    name: 'OpenAI',
    provider: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    description: 'OpenAI 官方 API',
    models: ['gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    supportsVision: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    provider: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    description: 'Anthropic Claude API',
    models: ['claude-sonnet-4', 'claude-opus-4', 'claude-3-5-sonnet'],
    supportsVision: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  {
    id: 'custom',
    name: '自定义',
    provider: 'custom',
    description: '自定义 OpenAI 兼容 API',
    supportsVision: true,
    supportsStreaming: true,
    supportsTools: true,
  },
]
