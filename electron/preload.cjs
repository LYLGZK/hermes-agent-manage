const { contextBridge, ipcRenderer } = require('electron');

console.log('[Preload] Script loading...');
console.log('[Preload] contextBridge available:', typeof contextBridge !== 'undefined');
console.log('[Preload] ipcRenderer available:', typeof ipcRenderer !== 'undefined');

// 暴露 API 给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // Hermes 路径
  detectHermesPath: () => ipcRenderer.invoke('detect-hermes-path'),
  
  // 文件操作
  readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('write-file', filePath, content),
  openInEditor: (filePath) => ipcRenderer.invoke('open-in-editor', filePath),
  listDirectory: (dirPath) => ipcRenderer.invoke('list-directory', dirPath),
  // 别名，兼容 hermesService.ts 的调用方式
  listDir: (dirPath) => ipcRenderer.invoke('list-directory', dirPath),
  
  // Hermes 配置操作（使用 readFile/writeFile 替代）
  loadConfig: (hermesPath) => ipcRenderer.invoke('load-config', hermesPath),
  saveConfig: (hermesPath, config) => ipcRenderer.invoke('save-config', hermesPath, config),
  loadEnvVariables: (hermesPath) => ipcRenderer.invoke('load-env-variables', hermesPath),
  saveEnvVariable: (hermesPath, key, value) => ipcRenderer.invoke('save-env-variable', hermesPath, key, value),
  deleteEnvVariable: (hermesPath, key) => ipcRenderer.invoke('delete-env-variable', hermesPath, key),
  
  // Hermes 数据列表
  listSessions: (hermesPath) => ipcRenderer.invoke('list-sessions', hermesPath),
  getSessionDetail: (hermesPath, sessionId) => ipcRenderer.invoke('get-session-detail', hermesPath, sessionId),
  listMemories: (hermesPath) => ipcRenderer.invoke('get-memories'),
  listSkills: (hermesPath) => ipcRenderer.invoke('list-skills', hermesPath),
  installSkill: (identifier, category, method) => ipcRenderer.invoke('install-skill', identifier, category, method),
  getSkillDetail: (skillPath) => ipcRenderer.invoke('get-skill-detail', skillPath),
  readSkillFile: (filePath) => ipcRenderer.invoke('read-skill-file', filePath),
  writeSkillFile: (filePath, content) => ipcRenderer.invoke('write-skill-file', filePath, content),
  listMcpServers: (hermesPath) => ipcRenderer.invoke('list-mcp-servers', hermesPath),
  listLogs: (hermesPath) => ipcRenderer.invoke('list-logs', hermesPath),
  
  // 操作日志
  addOperationLog: (log) => ipcRenderer.invoke('add-operation-log', log),
  getOperationLogs: (filters) => ipcRenderer.invoke('get-operation-logs', filters),
  deleteOperationLog: (id) => ipcRenderer.invoke('delete-operation-log', id),
  clearOldLogs: (days) => ipcRenderer.invoke('clear-old-logs', days),
  
  // 定时任务
  getScheduledTasks: () => ipcRenderer.invoke('get-scheduled-tasks'),
  saveScheduledTask: (task) => ipcRenderer.invoke('save-scheduled-task', task),
  deleteScheduledTask: (taskId) => ipcRenderer.invoke('delete-scheduled-task', taskId),
  
  // Agent
  getAgents: () => ipcRenderer.invoke('get-agents'),
  saveAgent: (agent) => ipcRenderer.invoke('save-agent', agent),
  deleteAgent: (agentId) => ipcRenderer.invoke('delete-agent', agentId),
  
  // 记忆
  getMemories: () => ipcRenderer.invoke('get-memories'),
  saveMemory: (memory) => ipcRenderer.invoke('save-memory', memory),
  deleteMemory: (memoryId, memoryName) => ipcRenderer.invoke('delete-memory', memoryId, memoryName),
  
  // 回滚操作
  rollbackOperation: (logId) => ipcRenderer.invoke('rollback-operation', logId),
  
  // 模型管理（基于 Hermes config.yaml）
  getModels: () => ipcRenderer.invoke('get-models'),
  saveMainModel: (modelConfig) => ipcRenderer.invoke('save-main-model', modelConfig),
  saveAuxiliaryModel: (type, modelConfig) => ipcRenderer.invoke('save-auxiliary-model', { type, modelConfig }),
  saveProviderConfig: (providerId, providerConfig) => ipcRenderer.invoke('save-provider-config', { providerId, providerConfig }),
  saveCredentialPool: (providerId, strategy) => ipcRenderer.invoke('save-credential-pool', { providerId, strategy }),
  saveApiKey: (provider, apiKey) => ipcRenderer.invoke('save-api-key', { provider, apiKey }),
  
  // Provider 配置管理（从 providers.yaml 动态读取）
  getProvidersConfig: () => ipcRenderer.invoke('get-providers-config'),
  saveProvidersConfig: (config) => ipcRenderer.invoke('save-providers-config', config),

  // 渠道管理（基于 Hermes config.yaml providers）
  getChannels: () => ipcRenderer.invoke('get-channels'),
  saveChannel: (channel) => ipcRenderer.invoke('save-channel', channel),
  deleteChannel: (channelId) => ipcRenderer.invoke('delete-channel', channelId),
  setDefaultChannel: (channelId) => ipcRenderer.invoke('set-default-channel', channelId),

  // 检查点管理
  getCheckpoints: () => ipcRenderer.invoke('get-checkpoints'),
  getCheckpointDetail: (checkpointId) => ipcRenderer.invoke('get-checkpoint-detail', checkpointId),
  deleteCheckpoint: (checkpointId) => ipcRenderer.invoke('delete-checkpoint', checkpointId),
  restoreCheckpoint: (checkpointId) => ipcRenderer.invoke('restore-checkpoint', checkpointId),

  // 聊天功能
  sendChatMessage: (params) => ipcRenderer.invoke('send-chat-message', params),
  
  // 插件管理
  listPlugins: () => ipcRenderer.invoke('list-plugins'),
  enablePlugin: (name) => ipcRenderer.invoke('enable-plugin', name),
  disablePlugin: (name) => ipcRenderer.invoke('disable-plugin', name),
  installPlugin: (identifier) => ipcRenderer.invoke('install-plugin', identifier),
  removePlugin: (name) => ipcRenderer.invoke('remove-plugin', name),
  updatePlugin: (name) => ipcRenderer.invoke('update-plugin', name),

  // 命令支持
  getCommands: () => ipcRenderer.invoke('get-commands'),
  executeCommand: (command) => ipcRenderer.invoke('execute-command', command),

  // 学习中心
  fetchDocPage: (url) => ipcRenderer.invoke('fetch-doc-page', url),
  translateDocPage: (url) => ipcRenderer.invoke('translate-doc-page', url),
  translateText: (text) => ipcRenderer.invoke('translate-text', text),

  // 剪贴板写入
  writeClipboard: (text) => ipcRenderer.invoke('write-clipboard', text),

  // 工具管理
  listTools: () => ipcRenderer.invoke('list-tools'),
  enableTool: (toolName, pluginName) => ipcRenderer.invoke('enable-tool', toolName, pluginName),
  disableTool: (toolName, pluginName) => ipcRenderer.invoke('disable-tool', toolName, pluginName),
  importTool: (identifier) => ipcRenderer.invoke('import-tool', identifier),
  updateTool: (toolName, pluginName) => ipcRenderer.invoke('update-tool', toolName, pluginName),
  removeTool: (toolName, pluginName) => ipcRenderer.invoke('remove-tool', toolName, pluginName),
  readToolFile: (filePath) => ipcRenderer.invoke('read-tool-file', filePath),
  writeToolFile: (filePath, content) => ipcRenderer.invoke('write-tool-file', filePath, content),
});

console.log('[Preload] electronAPI exposed successfully');
