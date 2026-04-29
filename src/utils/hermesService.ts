// Electron API 类型声明
declare global {
  interface Window {
    electronAPI: {
      detectHermesPath: () => Promise<string | null>;
      readFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>;
      writeFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>;
      listDir: (dirPath: string) => Promise<{ success: boolean; files?: FileInfo[]; error?: string }>;
      loadConfig: (hermesPath: string) => Promise<{ success: boolean; config?: HermesConfig; error?: string }>;
      saveConfig: (hermesPath: string, config: HermesConfig) => Promise<{ success: boolean; error?: string }>;
      loadEnvVariables: (hermesPath: string) => Promise<{ success: boolean; variables?: EnvVariable[]; error?: string }>;
      saveEnvVariable: (hermesPath: string, key: string, value: string) => Promise<{ success: boolean; error?: string }>;
      deleteEnvVariable: (hermesPath: string, key: string) => Promise<{ success: boolean; error?: string }>;
      listSessions: (hermesPath: string) => Promise<{ success: boolean; sessions?: Session[]; error?: string }>;
      getSessionDetail: (hermesPath: string, sessionId: string) => Promise<{ success: boolean; session?: Session; error?: string }>;
      listMemories: (hermesPath: string) => Promise<{ success: boolean; memories?: Memory[]; error?: string }>;
      listSkills: (hermesPath: string) => Promise<{ success: boolean; skills?: Skill[]; error?: string }>;
      installSkill: (identifier: string, category?: string, method?: 'hermes' | 'npx') => Promise<{ success: boolean; output?: string; error?: string }>;
      getSkillDetail: (skillPath: string) => Promise<{ success: boolean; detail?: SkillDetail; error?: string }>;
      readSkillFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>;
      writeSkillFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>;
      listMcpServers: (hermesPath: string) => Promise<{ success: boolean; servers?: McpServerInfo[]; error?: string }>;
      listPlugins: () => Promise<{ success: boolean; plugins?: Plugin[]; error?: string }>;
      enablePlugin: (name: string) => Promise<{ success: boolean; error?: string }>;
      disablePlugin: (name: string) => Promise<{ success: boolean; error?: string }>;
      installPlugin: (identifier: string) => Promise<{ success: boolean; error?: string; message?: string }>;
      removePlugin: (name: string) => Promise<{ success: boolean; error?: string }>;
      updatePlugin: (name: string) => Promise<{ success: boolean; error?: string; message?: string }>;
      listLogs: (hermesPath: string) => Promise<{ success: boolean; logs?: LogFile[]; error?: string }>;
      openInEditor: (filePath: string) => Promise<{ success: boolean; error?: string }>;
      listTools: () => Promise<{ success: boolean; tools?: Tool[]; error?: string }>;
      enableTool: (toolName: string, pluginName: string) => Promise<{ success: boolean; error?: string }>;
      disableTool: (toolName: string, pluginName: string) => Promise<{ success: boolean; error?: string }>;
      importTool: (identifier: string) => Promise<{ success: boolean; error?: string; message?: string }>;
      updateTool: (toolName: string, pluginName: string) => Promise<{ success: boolean; error?: string; message?: string }>;
      removeTool: (toolName: string, pluginName: string) => Promise<{ success: boolean; error?: string }>;
      readToolFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>;
      writeToolFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>;
    };
  }
}

import type { HermesConfig, EnvVariable, Session, Memory, Skill, SkillDetail, McpServerInfo, LogFile, FileInfo, Plugin, Tool } from '../types'
import { createLogger } from './logger'

const log = createLogger('hermesService')

// 检测 Hermes 路径
export async function detectHermesPath(): Promise<string | null> {
  log.debug('detectHermesPath called', window.electronAPI)
  if (window.electronAPI) {
    log.debug('window.electronAPI is available')
    try {
      const path = await window.electronAPI.detectHermesPath()
      log.info('Detected path:', path)
      return path
    } catch (err) {
      log.error('Error detecting path:', err)
      return null
    }
  }

  log.warn('Electron API not available')
  // Fallback: 浏览器环境使用模拟路径（仅用于开发）
  const home = typeof process !== 'undefined' ? process.env.HOME : ''
  const mockPath = home ? `${home}/.hermes` : null
  log.warn('Using mock path:', mockPath)
  return mockPath
}

// 列出目录内容
export async function listDirectory(dirPath: string): Promise<FileInfo[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.listDir(dirPath)
    if (result.success && result.files) {
      return result.files
    }
    return []
  }
  return []
}

// 读取文件
export async function readFile(filePath: string): Promise<string> {
  if (window.electronAPI) {
    const result = await window.electronAPI.readFile(filePath)
    if (result.success && result.content !== undefined) {
      return result.content
    }
    throw new Error(result.error || 'Failed to read file')
  }
  throw new Error('Electron API not available')
}

// 写入文件
export async function writeFile(filePath: string, content: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.writeFile(filePath, content)
    if (!result.success) {
      throw new Error(result.error || 'Failed to write file')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 加载配置
export async function loadConfig(hermesPath: string): Promise<HermesConfig> {
  if (window.electronAPI) {
    const result = await window.electronAPI.loadConfig(hermesPath)
    if (result.success) {
      return result.config || {}
    }
    throw new Error(result.error || 'Failed to load config')
  }
  return {}
}

// 保存配置
export async function saveConfig(hermesPath: string, config: HermesConfig): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.saveConfig(hermesPath, config)
    if (!result.success) {
      throw new Error(result.error || 'Failed to save config')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 加载环境变量
export async function loadEnvVariables(hermesPath: string): Promise<EnvVariable[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.loadEnvVariables(hermesPath)
    if (result.success) {
      return result.variables || []
    }
    throw new Error(result.error || 'Failed to load env variables')
  }
  return []
}

// 保存环境变量
export async function saveEnvVariable(hermesPath: string, key: string, value: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.saveEnvVariable(hermesPath, key, value)
    if (!result.success) {
      throw new Error(result.error || 'Failed to save env variable')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 删除环境变量
export async function deleteEnvVariable(hermesPath: string, key: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.deleteEnvVariable(hermesPath, key)
    if (!result.success) {
      throw new Error(result.error || 'Failed to delete env variable')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 加载会话列表
export async function loadSessions(hermesPath: string): Promise<Session[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.listSessions(hermesPath)
    if (result.success) {
      return result.sessions || []
    }
    throw new Error(result.error || 'Failed to load sessions')
  }
  return []
}

// 加载会话详情
export async function loadSessionDetail(hermesPath: string, sessionId: string): Promise<Session | null> {
  if (window.electronAPI) {
    const result = await window.electronAPI.getSessionDetail(hermesPath, sessionId)
    if (result.success) {
      return result.session || null
    }
    return null
  }
  return null
}

// 加载记忆
export async function loadMemories(): Promise<Memory[]> {
  if (window.electronAPI) {
    // 使用 getMemories API，直接返回数组
    const result = await (window.electronAPI as any).getMemories()
    // getMemories 直接返回数组，不是 {success, memories} 格式
    return result || []
  }
  return []
}

// 加载技能
export async function loadSkills(hermesPath: string): Promise<Skill[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.listSkills(hermesPath)
    if (result.success) {
      return result.skills || []
    }
    throw new Error(result.error || 'Failed to load skills')
  }
  return []
}

// 安装技能
export async function installSkill(identifier: string, category?: string, method?: 'hermes' | 'npx'): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.installSkill(identifier, category, method)
    if (!result.success) {
      throw new Error(result.error || '安装技能失败')
    }
  }
}

// 获取技能详情
export async function getSkillDetail(skillPath: string): Promise<SkillDetail> {
  if (window.electronAPI) {
    const result = await window.electronAPI.getSkillDetail(skillPath)
    if (result.success && result.detail) {
      return result.detail
    }
    throw new Error(result.error || '获取技能详情失败')
  }
  throw new Error('Electron API 不可用')
}

// 读取技能关联文件内容
export async function readSkillFile(filePath: string): Promise<string> {
  if (window.electronAPI) {
    const result = await window.electronAPI.readSkillFile(filePath)
    if (result.success) {
      return result.content || ''
    }
    throw new Error(result.error || '读取文件失败')
  }
  throw new Error('Electron API 不可用')
}

// 写入技能文件
export async function writeSkillFile(filePath: string, content: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.writeSkillFile(filePath, content)
    if (!result.success) {
      throw new Error(result.error || '写入文件失败')
    }
    return
  }
  throw new Error('Electron API 不可用')
}

// 获取 MCP Server 列表
export async function listMcpServers(hermesPath: string): Promise<McpServerInfo[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.listMcpServers(hermesPath)
    if (!result.success) {
      throw new Error(result.error || '获取 MCP 服务列表失败')
    }
    return result.servers || []
  }
  throw new Error('Electron API 不可用')
}

// 加载插件列表
export async function loadPlugins(): Promise<Plugin[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.listPlugins()
    if (result.success) {
      return result.plugins || []
    }
    throw new Error(result.error || 'Failed to load plugins')
  }
  return []
}

// 启用插件
export async function enablePlugin(name: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.enablePlugin(name)
    if (!result.success) {
      throw new Error(result.error || 'Failed to enable plugin')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 禁用插件
export async function disablePlugin(name: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.disablePlugin(name)
    if (!result.success) {
      throw new Error(result.error || 'Failed to disable plugin')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 安装插件
export async function installPlugin(identifier: string): Promise<string> {
  if (window.electronAPI) {
    const result = await window.electronAPI.installPlugin(identifier)
    if (!result.success) {
      throw new Error(result.error || 'Failed to install plugin')
    }
    return result.message || '插件安装成功'
  }
  throw new Error('Electron API not available')
}

// 删除插件
export async function removePlugin(name: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.removePlugin(name)
    if (!result.success) {
      throw new Error(result.error || 'Failed to remove plugin')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 更新插件
export async function updatePlugin(name: string): Promise<string> {
  if (window.electronAPI) {
    const result = await window.electronAPI.updatePlugin(name)
    if (!result.success) {
      throw new Error(result.error || 'Failed to update plugin')
    }
    return result.message || '插件更新成功'
  }
  throw new Error('Electron API not available')
}

// 加载日志
export async function loadLogs(hermesPath: string): Promise<LogFile[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.listLogs(hermesPath)
    if (result.success) {
      return result.logs || []
    }
    throw new Error(result.error || 'Failed to load logs')
  }
  return []
}

// 用系统编辑器打开文件
export async function openInEditor(filePath: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.openInEditor(filePath)
    if (!result.success) {
      throw new Error(result.error || 'Failed to open in editor')
    }
    return
  }
  throw new Error('请使用 Electron 模式运行应用（npm run dev:electron）以使用此功能')
}

// 格式化文件大小
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'

  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// ============== 工具管理 ==============

// 加载工具列表
export async function loadTools(): Promise<Tool[]> {
  if (window.electronAPI) {
    const result = await window.electronAPI.listTools()
    if (result.success) {
      return result.tools || []
    }
    throw new Error(result.error || 'Failed to load tools')
  }
  return []
}

// 启用工具
export async function enableTool(toolName: string, pluginName: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.enableTool(toolName, pluginName)
    if (!result.success) {
      throw new Error(result.error || 'Failed to enable tool')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 禁用工具
export async function disableTool(toolName: string, pluginName: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.disableTool(toolName, pluginName)
    if (!result.success) {
      throw new Error(result.error || 'Failed to disable tool')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 导入/安装工具
export async function importTool(identifier: string): Promise<string> {
  if (window.electronAPI) {
    const result = await window.electronAPI.importTool(identifier)
    if (!result.success) {
      throw new Error(result.error || 'Failed to import tool')
    }
    return result.message || '工具安装成功'
  }
  throw new Error('Electron API not available')
}

// 更新工具
export async function updateTool(toolName: string, pluginName: string): Promise<string> {
  if (window.electronAPI) {
    const result = await window.electronAPI.updateTool(toolName, pluginName)
    if (!result.success) {
      throw new Error(result.error || 'Failed to update tool')
    }
    return result.message || '工具更新成功'
  }
  throw new Error('Electron API not available')
}

// 删除工具
export async function removeTool(toolName: string, pluginName: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.removeTool(toolName, pluginName)
    if (!result.success) {
      throw new Error(result.error || 'Failed to remove tool')
    }
    return
  }
  throw new Error('Electron API not available')
}

// 读取工具文件
export async function readToolFile(filePath: string): Promise<string> {
  if (window.electronAPI) {
    const result = await window.electronAPI.readToolFile(filePath)
    if (result.success && result.content !== undefined) {
      return result.content
    }
    throw new Error(result.error || 'Failed to read tool file')
  }
  throw new Error('Electron API not available')
}

// 写入工具文件
export async function writeToolFile(filePath: string, content: string): Promise<void> {
  if (window.electronAPI) {
    const result = await window.electronAPI.writeToolFile(filePath, content)
    if (!result.success) {
      throw new Error(result.error || 'Failed to write tool file')
    }
    return
  }
  throw new Error('Electron API not available')
}

export {}
