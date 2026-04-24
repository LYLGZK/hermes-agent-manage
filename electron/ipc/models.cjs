// Models & Channels IPC module — 模型管理、渠道管理、Provider 配置

function register(ipcMain, deps) {
  const { path, fs, yaml, detectHermesPath, addOperationLog,
          getHermesConfig, saveHermesConfig, getEnvFile, saveEnvFile, getApiKeyEnvVar, hasApiKeyConfigured } = deps;

  // ============== 默认配置 ==============

  const DEFAULT_PROVIDERS = [
    { id: 'openrouter', name: 'OpenRouter', icon: '🌐', description: '支持 200+ 模型' },
    { id: 'anthropic', name: 'Anthropic', icon: '🤖', description: 'Claude 系列模型' },
    { id: 'nous', name: 'Nous Portal', icon: '🔮', description: 'Nous Research 官方' },
    { id: 'openai', name: 'OpenAI', icon: '💬', description: 'GPT 系列模型' },
    { id: 'gemini', name: 'Google Gemini', icon: '🔷', description: 'Google AI 模型' },
    { id: 'deepseek', name: 'DeepSeek', icon: '🦊', description: '国产大模型' },
    { id: 'zai', name: 'Z.AI / 智谱', icon: '📊', description: '智谱 AI GLM' },
    { id: 'kimi', name: 'Kimi / 月之暗面', icon: '🌙', description: 'Moonshot AI' },
    { id: 'minimax', name: 'MiniMax', icon: '📱', description: 'MiniMax 国际版' },
    { id: 'huggingface', name: 'HuggingFace', icon: '🤗', description: '开源模型平台' },
    { id: 'nvidia', name: 'NVIDIA NIM', icon: '🟢', description: 'NVIDIA NIM' },
    { id: 'ollama', name: 'Ollama', icon: '🦙', description: '本地模型服务' },
    { id: 'custom', name: '自定义端点', icon: '⚙️', description: 'OpenAI 兼容端点' },
    { id: 'auto', name: '自动检测', icon: '🔄', description: '自动检测可用 Provider' },
  ];

  const DEFAULT_AUXILIARY_TYPES = [
    { id: 'vision', name: '视觉分析', description: '图像分析和浏览器截图', icon: '👁️' },
    { id: 'web_extract', name: '网页提取', description: '网页内容提取', icon: '🌐' },
    { id: 'approval', name: '命令审批', description: '危险命令分类', icon: '✅' },
    { id: 'compression', name: '上下文压缩', description: '上下文压缩模型', icon: '📦' },
    { id: 'session_search', name: '会话搜索', description: '跨会话搜索摘要', icon: '🔍' },
    { id: 'skills_hub', name: '技能中心', description: '技能管理模型', icon: '🎯' },
    { id: 'mcp', name: 'MCP 调度', description: 'MCP 工具调度', icon: '🔧' },
    { id: 'flush_memories', name: '记忆刷新', description: '记忆刷新模型', icon: '💭' },
  ];

  // ============== 辅助函数 ==============

  function getProvidersConfig() {
    const hermesPath = detectHermesPath();
    if (!hermesPath) {
      return { providers: DEFAULT_PROVIDERS, auxiliary_types: DEFAULT_AUXILIARY_TYPES };
    }

    const providersPath = path.join(hermesPath, 'providers.yaml');
    if (!fs.existsSync(providersPath)) {
      const defaultConfig = { providers: DEFAULT_PROVIDERS, auxiliary_types: DEFAULT_AUXILIARY_TYPES };
      try {
        fs.writeFileSync(providersPath, yaml.dump(defaultConfig, { indent: 2 }), 'utf-8');
      } catch (error) {
        console.error('Failed to create providers.yaml:', error.message);
      }
      return defaultConfig;
    }

    try {
      const content = fs.readFileSync(providersPath, 'utf-8');
      const config = yaml.load(content) || {};
      return {
        providers: config.providers || DEFAULT_PROVIDERS,
        auxiliary_types: config.auxiliary_types || DEFAULT_AUXILIARY_TYPES,
      };
    } catch (error) {
      console.error('Failed to read providers.yaml:', error.message);
      return { providers: DEFAULT_PROVIDERS, auxiliary_types: DEFAULT_AUXILIARY_TYPES };
    }
  }

  function saveProvidersConfig(config) {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };
    const providersPath = path.join(hermesPath, 'providers.yaml');
    try {
      const yamlContent = yaml.dump(config, { indent: 2 });
      fs.writeFileSync(providersPath, yamlContent, 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  function getProviderDescription(providerId, supportedProviders) {
    const provider = supportedProviders.find(p => p.id === providerId);
    return provider ? `${provider.icon} ${provider.description}` : `Provider: ${providerId}`;
  }

  // ============== IPC Handlers ==============

  // 获取模型配置
  ipcMain.handle('get-models', () => {
    const config = getHermesConfig();
    const envVars = getEnvFile();
    const { providers: supportedProviders, auxiliary_types } = getProvidersConfig();

    const mainModel = config.model || {};
    const auxiliaryModels = config.auxiliary || {};

    // 构建凭证池
    const credentialPools = {};
    for (const [providerId, strategy] of Object.entries(config.credential_pool_strategies || {})) {
      credentialPools[providerId] = strategy;
    }

    return {
      success: true,
      mainModel,
      auxiliaryModels,
      providers: config.providers || {},
      credentialPools,
      supportedProviders,
      auxiliaryModelTypes: auxiliary_types,
      envVars,
    };
  });

  // 保存主模型
  ipcMain.handle('save-main-model', (_, modelConfig) => {
    const config = getHermesConfig();
    const beforeConfig = config.model ? { ...config.model } : null;

    if (!config.model) { config.model = {}; }

    config.model.provider = modelConfig.provider;
    config.model.model = modelConfig.model;
    config.model.base_url = modelConfig.base_url || '';

    if (modelConfig.api_key) {
      const envKey = getApiKeyEnvVar(modelConfig.provider);
      if (envKey) { saveEnvFile({ [envKey]: modelConfig.api_key }); }
    }

    const result = saveHermesConfig(config);
    if (result.success) {
      addOperationLog({
        actionType: 'update', targetType: 'model', targetId: 'main-model',
        targetName: `${modelConfig.provider}/${modelConfig.model}`,
        beforeValue: beforeConfig, afterValue: config.model,
        details: `主模型已更新为 ${modelConfig.provider}/${modelConfig.model}`,
      });
    }
    return result;
  });

  // 保存辅助模型
  ipcMain.handle('save-auxiliary-model', (_, { type, modelConfig }) => {
    const config = getHermesConfig();
    const beforeConfig = config.auxiliary?.[type] ? { ...config.auxiliary[type] } : null;

    if (!config.auxiliary) { config.auxiliary = {}; }

    config.auxiliary[type] = {
      provider: modelConfig.provider || 'auto',
      model: modelConfig.model || '',
      base_url: modelConfig.base_url || '',
      timeout: modelConfig.timeout || 30,
    };

    if (modelConfig.api_key) {
      const envKey = getApiKeyEnvVar(modelConfig.provider);
      if (envKey) { saveEnvFile({ [envKey]: modelConfig.api_key }); }
    }

    const result = saveHermesConfig(config);
    if (result.success) {
      const { auxiliary_types } = getProvidersConfig();
      const typeInfo = auxiliary_types.find(t => t.id === type);
      addOperationLog({
        actionType: 'update', targetType: 'model', targetId: `auxiliary-${type}`,
        targetName: typeInfo?.name || type,
        beforeValue: beforeConfig, afterValue: config.auxiliary[type],
        details: `辅助模型 [${typeInfo?.name || type}] 已更新`,
      });
    }
    return result;
  });

  // 保存 Provider 配置
  ipcMain.handle('save-provider-config', (_, { providerId, providerConfig }) => {
    const config = getHermesConfig();
    const beforeConfig = config.providers?.[providerId] ? { ...config.providers[providerId] } : null;

    if (!config.providers) { config.providers = {}; }
    config.providers[providerId] = providerConfig;

    const result = saveHermesConfig(config);
    if (result.success) {
      addOperationLog({
        actionType: 'update', targetType: 'model', targetId: `provider-${providerId}`,
        targetName: providerId, beforeValue: beforeConfig, afterValue: providerConfig,
        details: `Provider [${providerId}] 配置已更新`,
      });
    }
    return result;
  });

  // 保存凭证池策略
  ipcMain.handle('save-credential-pool', (_, { providerId, strategy }) => {
    const config = getHermesConfig();
    const beforeStrategy = config.credential_pool_strategies?.[providerId];

    if (!config.credential_pool_strategies) { config.credential_pool_strategies = {}; }
    config.credential_pool_strategies[providerId] = strategy;

    const result = saveHermesConfig(config);
    if (result.success) {
      addOperationLog({
        actionType: 'update', targetType: 'model', targetId: `pool-${providerId}`,
        targetName: providerId,
        beforeValue: { strategy: beforeStrategy }, afterValue: { strategy },
        details: `Provider [${providerId}] 凭证池策略已更新为 ${strategy}`,
      });
    }
    return result;
  });

  // 保存 API Key
  ipcMain.handle('save-api-key', (_, { provider, apiKey }) => {
    const envKey = getApiKeyEnvVar(provider);
    if (!envKey) {
      return { success: false, error: '不支持此 Provider 的 API Key 保存' };
    }

    const result = saveEnvFile({ [envKey]: apiKey });
    if (result.success) {
      addOperationLog({
        actionType: 'update', targetType: 'model', targetId: `apikey-${provider}`,
        targetName: provider, beforeValue: null,
        afterValue: { masked: apiKey ? '***' + apiKey.slice(-4) : '' },
        details: `Provider [${provider}] API Key 已更新`,
      });
    }
    return result;
  });

  // 获取渠道列表
  ipcMain.handle('get-channels', () => {
    const config = getHermesConfig();
    const envVars = getEnvFile();
    const { providers: supportedProviders } = getProvidersConfig();
    const providerConfigs = config.providers || {};

    const channels = [];
    for (const [providerId, providerConfig] of Object.entries(providerConfigs)) {
      if (typeof providerConfig === 'object' && providerConfig !== null) {
        channels.push({
          id: providerId, name: providerId, provider: providerId,
          description: getProviderDescription(providerId, supportedProviders),
          request_timeout_seconds: providerConfig.request_timeout_seconds || null,
          stale_timeout_seconds: providerConfig.stale_timeout_seconds || null,
          models: providerConfig.models || {},
          enabled: true,
        });
      }
    }

    const defaultProvider = config.model?.provider || 'auto';
    const defaultModel = config.model?.model || '';

    return { success: true, channels, defaultProvider, defaultModel, supportedProviders, envVars };
  });

  // 保存渠道配置
  ipcMain.handle('save-channel', (_, channel) => {
    const config = getHermesConfig();
    if (!config.providers) { config.providers = {}; }

    const providerConfig = {
      request_timeout_seconds: channel.request_timeout_seconds || null,
      stale_timeout_seconds: channel.stale_timeout_seconds || null,
    };

    if (channel.models) { providerConfig.models = channel.models; }
    config.providers[channel.id] = providerConfig;

    const result = saveHermesConfig(config);
    if (result.success) {
      addOperationLog({
        actionType: 'update', targetType: 'channel', targetId: channel.id,
        targetName: channel.name || channel.id,
        details: `渠道 [${channel.name || channel.id}] 配置已更新`,
      });
    }
    return result;
  });

  // 删除渠道配置
  ipcMain.handle('delete-channel', (_, channelId) => {
    const config = getHermesConfig();

    if (!config.providers || !config.providers[channelId]) {
      return { success: false, error: 'Provider not found' };
    }

    const beforeConfig = config.providers[channelId];
    delete config.providers[channelId];

    const result = saveHermesConfig(config);
    if (result.success) {
      addOperationLog({
        actionType: 'delete', targetType: 'channel', targetId: channelId,
        targetName: channelId, beforeValue: beforeConfig, afterValue: null,
        details: `Provider [${channelId}] 配置已删除`,
      });
    }
    return result;
  });

  // 设置默认 Provider
  ipcMain.handle('set-default-channel', (_, providerId) => {
    const config = getHermesConfig();
    const beforeProvider = config.model?.provider;

    if (!config.model) { config.model = {}; }
    config.model.provider = providerId;

    const result = saveHermesConfig(config);
    if (result.success) {
      addOperationLog({
        actionType: 'update', targetType: 'channel', targetId: 'default-provider',
        targetName: providerId,
        beforeValue: { provider: beforeProvider }, afterValue: { provider: providerId },
        details: `默认 Provider 已设置为 ${providerId}`,
      });
    }
    return result;
  });

  // 获取 Providers 配置
  ipcMain.handle('get-providers-config', () => {
    const { providers, auxiliary_types } = getProvidersConfig();
    return { success: true, providers, auxiliary_types };
  });

  // 保存 Providers 配置
  ipcMain.handle('save-providers-config', (_, config) => {
    const result = saveProvidersConfig(config);
    if (result.success) {
      addOperationLog({
        actionType: 'update', targetType: 'config', targetId: 'providers-config',
        targetName: 'Provider 配置', beforeValue: null, afterValue: config,
        details: 'Provider 和辅助模型类型配置已更新',
      });
    }
    return result;
  });
}

module.exports = { register };
