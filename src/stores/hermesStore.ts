import { create } from 'zustand'
import type { HermesState, HermesConfig, Session } from '../types'
import * as hermesService from '../utils/hermesService'

interface HermesStore extends HermesState {
  // Actions
  setHermesPath: (path: string) => void
  detectHermesPath: () => Promise<string | null>
  loadConfig: () => Promise<void>
  saveConfig: (config: HermesConfig) => Promise<void>
  loadEnvVariables: () => Promise<void>
  saveEnvVariable: (key: string, value: string) => Promise<void>
  deleteEnvVariable: (key: string) => Promise<void>
  loadSessions: () => Promise<void>
  loadSessionDetail: (sessionId: string) => Promise<Session | null>
  loadMemories: () => Promise<void>
  loadPlugins: () => Promise<void>
  enablePlugin: (name: string) => Promise<void>
  disablePlugin: (name: string) => Promise<void>
  installPlugin: (identifier: string) => Promise<void>
  removePlugin: (name: string) => Promise<void>
  updatePlugin: (name: string) => Promise<void>
  loadTools: () => Promise<void>
  enableTool: (toolName: string, pluginName: string) => Promise<void>
  disableTool: (toolName: string, pluginName: string) => Promise<void>
  importTool: (identifier: string) => Promise<void>
  removeTool: (toolName: string, pluginName: string) => Promise<void>
  updateTool: (toolName: string, pluginName: string) => Promise<void>
  loadSkills: () => Promise<void>
  installSkill: (identifier: string, category?: string, method?: 'hermes' | 'npx') => Promise<void>
  loadSkillDetail: (skillPath: string) => Promise<void>
  saveSkillMd: (filePath: string, content: string) => Promise<void>
  clearSkillDetail: () => void
  loadMcpServers: () => Promise<void>
  loadLogs: () => Promise<void>
  openInEditor: (filePath: string) => Promise<void>
  setCurrentSession: (session: Session | null) => void
  clearError: () => void
}

export const useHermesStore = create<HermesStore>((set, get) => ({
  // Initial state
  hermesPath: '',
  config: null,
  envVariables: [],
  sessions: [],
  currentSession: null,
  memories: [],
  skills: [],
  currentSkillDetail: null,
  mcpServers: [],
  plugins: [],
  tools: [],
  logs: [],
  isLoading: false,
  error: null,

  // Actions
  setHermesPath: (path: string) => {
    set({ hermesPath: path })
    localStorage.setItem('hermesPath', path)
  },

  detectHermesPath: async () => {
    set({ isLoading: true, error: null })
    try {
      const path = await hermesService.detectHermesPath()
      if (path) {
        set({ hermesPath: path, isLoading: false })
        localStorage.setItem('hermesPath', path)
        return path
      } else {
        set({
          error: '无法找到 Hermes Agent 配置目录，请检查是否已安装 Hermes Agent',
          isLoading: false
        })
        return null
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '检测 Hermes 路径失败',
        isLoading: false
      })
      return null
    }
  },

  loadConfig: async () => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      const config = await hermesService.loadConfig(hermesPath)
      set({ config, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载配置失败',
        isLoading: false
      })
    }
  },

  saveConfig: async (config: HermesConfig) => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      await hermesService.saveConfig(hermesPath, config)
      set({ config, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '保存配置失败',
        isLoading: false
      })
    }
  },

  loadEnvVariables: async () => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      const envVariables = await hermesService.loadEnvVariables(hermesPath)
      set({ envVariables, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载环境变量失败',
        isLoading: false
      })
    }
  },

  saveEnvVariable: async (key: string, value: string) => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      await hermesService.saveEnvVariable(hermesPath, key, value)
      await get().loadEnvVariables()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '保存环境变量失败',
        isLoading: false
      })
    }
  },

  deleteEnvVariable: async (key: string) => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      await hermesService.deleteEnvVariable(hermesPath, key)
      await get().loadEnvVariables()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '删除环境变量失败',
        isLoading: false
      })
    }
  },

  loadSessions: async () => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      const sessions = await hermesService.loadSessions(hermesPath)
      set({ sessions, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载会话失败',
        isLoading: false
      })
    }
  },

  loadSessionDetail: async (sessionId: string) => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return null
    }

    set({ isLoading: true, error: null })
    try {
      const session = await hermesService.loadSessionDetail(hermesPath, sessionId)
      set({ currentSession: session, isLoading: false })
      return session
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载会话详情失败',
        isLoading: false
      })
      return null
    }
  },

  loadMemories: async () => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      const memories = await hermesService.loadMemories()
      set({ memories, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载记忆失败',
        isLoading: false
      })
    }
  },

  loadPlugins: async () => {
    set({ isLoading: true, error: null })
    try {
      const plugins = await hermesService.loadPlugins()
      set({ plugins, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载插件失败',
        isLoading: false
      })
    }
  },

  enablePlugin: async (name: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.enablePlugin(name)
      await get().loadPlugins()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '启用插件失败',
        isLoading: false
      })
    }
  },

  disablePlugin: async (name: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.disablePlugin(name)
      await get().loadPlugins()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '禁用插件失败',
        isLoading: false
      })
    }
  },

  installPlugin: async (identifier: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.installPlugin(identifier)
      await get().loadPlugins()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '安装插件失败',
        isLoading: false
      })
    }
  },

  removePlugin: async (name: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.removePlugin(name)
      await get().loadPlugins()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '删除插件失败',
        isLoading: false
      })
    }
  },

  updatePlugin: async (name: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.updatePlugin(name)
      await get().loadPlugins()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '更新插件失败',
        isLoading: false
      })
    }
  },

  loadTools: async () => {
    set({ isLoading: true, error: null })
    try {
      const tools = await hermesService.loadTools()
      set({ tools, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载工具失败',
        isLoading: false
      })
    }
  },

  enableTool: async (toolName: string, pluginName: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.enableTool(toolName, pluginName)
      await get().loadTools()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '启用工具失败',
        isLoading: false
      })
    }
  },

  disableTool: async (toolName: string, pluginName: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.disableTool(toolName, pluginName)
      await get().loadTools()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '禁用工具失败',
        isLoading: false
      })
    }
  },

  importTool: async (identifier: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.importTool(identifier)
      await get().loadTools()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '导入工具失败',
        isLoading: false
      })
    }
  },

  removeTool: async (toolName: string, pluginName: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.removeTool(toolName, pluginName)
      await get().loadTools()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '删除工具失败',
        isLoading: false
      })
    }
  },

  updateTool: async (toolName: string, pluginName: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.updateTool(toolName, pluginName)
      await get().loadTools()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '更新工具失败',
        isLoading: false
      })
    }
  },

  loadSkills: async () => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      const skills = await hermesService.loadSkills(hermesPath)
      set({ skills, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载技能失败',
        isLoading: false
      })
    }
  },

  installSkill: async (identifier: string, category?: string, method?: 'hermes' | 'npx') => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.installSkill(identifier, category, method)
      await get().loadSkills()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '安装技能失败',
      })
      throw error // 重新抛出，让调用方（页面组件）能处理错误
    } finally {
      // 确保 isLoading 一定被重置（loadSkills 内部也会设置，但这里兜底）
      set({ isLoading: false })
    }
  },

  loadSkillDetail: async (skillPath: string) => {
    set({ isLoading: true, error: null })
    try {
      const detail = await hermesService.getSkillDetail(skillPath)
      set({ currentSkillDetail: detail, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '获取技能详情失败',
        isLoading: false,
      })
    }
  },

  saveSkillMd: async (filePath: string, content: string) => {
    set({ isLoading: true, error: null })
    try {
      await hermesService.writeSkillFile(filePath, content)
      // 保存后更新 currentSkillDetail 中的 skillMdContent
      const { currentSkillDetail } = get()
      if (currentSkillDetail) {
        set({
          currentSkillDetail: { ...currentSkillDetail, skillMdContent: content },
          isLoading: false,
        })
      } else {
        set({ isLoading: false })
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '保存技能文件失败',
        isLoading: false,
      })
      throw error
    }
  },

  clearSkillDetail: () => {
    set({ currentSkillDetail: null })
  },

  loadMcpServers: async () => {
    const { hermesPath } = get()
    if (!hermesPath) return
    set({ isLoading: true, error: null })
    try {
      const servers = await hermesService.listMcpServers(hermesPath)
      set({ mcpServers: servers, isLoading: false })
    } catch (error: any) {
      set({ error: error.message, isLoading: false })
    }
  },

  loadLogs: async () => {
    const { hermesPath } = get()
    if (!hermesPath) {
      set({ error: '请先设置 Hermes 路径' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      const logs = await hermesService.loadLogs(hermesPath)
      set({ logs, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '加载日志失败',
        isLoading: false
      })
    }
  },

  openInEditor: async (filePath: string) => {
    try {
      await hermesService.openInEditor(filePath)
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '打开编辑器失败'
      })
    }
  },

  setCurrentSession: (session: Session | null) => {
    set({ currentSession: session })
  },

  clearError: () => {
    set({ error: null })
  },
}))
