// Config IPC module — Hermes config, env variables, helper functions

function register(ipcMain, deps) {
  const { path, fs, yaml, detectHermesPath } = deps;

  // 读取 Hermes config.yaml
  function getHermesConfig() {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return null;

    const configPath = path.join(hermesPath, 'config.yaml');
    if (!fs.existsSync(configPath)) {
      return {};
    }

    try {
      const content = fs.readFileSync(configPath, 'utf-8');
      return yaml.load(content) || {};
    } catch (error) {
      console.error('Failed to read config.yaml:', error.message);
      return {};
    }
  }

  // 保存 Hermes config.yaml
  function saveHermesConfig(config) {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const configPath = path.join(hermesPath, 'config.yaml');
    try {
      const yamlContent = yaml.dump(config, { indent: 2, lineWidth: -1 });
      fs.writeFileSync(configPath, yamlContent, 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // 获取 .env 文件内容
  function getEnvFile() {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return {};

    const envPath = path.join(hermesPath, '.env');
    if (!fs.existsSync(envPath)) {
      return {};
    }

    try {
      const content = fs.readFileSync(envPath, 'utf-8');
      const env = {};
      content.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          const [key, ...valueParts] = trimmed.split('=');
          if (key) {
            env[key.trim()] = valueParts.join('=').trim();
          }
        }
      });
      return env;
    } catch (error) {
      return {};
    }
  }

  // 保存 .env 文件
  function saveEnvFile(envVars) {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const envPath = path.join(hermesPath, '.env');
    try {
      const lines = [];
      // 保留注释和现有内容（处理已存在但不在 envVars 中的键）
      const existingEnv = getEnvFile();
      const allKeys = new Set([...Object.keys(existingEnv), ...Object.keys(envVars)]);

      for (const key of allKeys) {
        if (envVars[key] !== undefined && envVars[key] !== null) {
          lines.push(`${key}=${envVars[key]}`);
        } else if (existingEnv[key]) {
          lines.push(`${key}=${existingEnv[key]}`);
        }
      }

      fs.writeFileSync(envPath, lines.join('\n') + '\n', 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // 获取 API Key 对应的环境变量名
  function getApiKeyEnvVar(provider, type = 'main') {
    const providerKeyMap = {
      'openrouter': 'OPENROUTER_API_KEY',
      'anthropic': 'ANTHROPIC_API_KEY',
      'openai': 'OPENAI_API_KEY',
      'gemini': 'GOOGLE_API_KEY',
      'deepseek': 'DEEPSEEK_API_KEY',
      'zai': 'GLM_API_KEY',
      'kimi': 'KIMI_API_KEY',
      'minimax': 'MINIMAX_API_KEY',
      'minimax-cn': 'MINIMAX_CN_API_KEY',
      'huggingface': 'HF_TOKEN',
      'nvidia': 'NVIDIA_API_KEY',
      'xiaomi': 'XIAOMI_API_KEY',
      'ollama': 'OLLAMA_API_KEY',
      'nous': 'NOUS_API_KEY',
      'nous-api': 'NOUS_API_KEY',
    };

    if (type === 'main') {
      return providerKeyMap[provider] || null;
    }

    return null;
  }

  // 检查 API Key 是否已配置（有实际值）
  function hasApiKeyConfigured(provider, envVars) {
    const envVarName = getApiKeyEnvVar(provider);
    if (!envVarName) return false;
    const value = envVars[envVarName];
    return value && value.trim().length > 0;
  }

  // Hermes 配置操作
  ipcMain.handle('load-config', (_, hermesPath) => {
    try {
      const configPath = path.join(hermesPath, 'config.json');
      if (!fs.existsSync(configPath)) {
        return { success: true, config: {} };
      }
      const content = fs.readFileSync(configPath, 'utf-8');
      return { success: true, config: JSON.parse(content) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('save-config', (_, hermesPath, config) => {
    try {
      const configPath = path.join(hermesPath, 'config.json');
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('load-env-variables', (_, hermesPath) => {
    try {
      const envPath = path.join(hermesPath, '.env');
      if (!fs.existsSync(envPath)) {
        return { success: true, variables: [] };
      }
      const content = fs.readFileSync(envPath, 'utf-8');
      const variables = content.split('\n')
        .filter(line => line.includes('='))
        .map(line => {
          const [key, ...valueParts] = line.split('=');
          return {
            key: key.trim(),
            value: valueParts.join('=').trim(),
          };
        });
      return { success: true, variables };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('save-env-variable', (_, hermesPath, key, value) => {
    try {
      const envPath = path.join(hermesPath, '.env');
      let content = '';
      if (fs.existsSync(envPath)) {
        content = fs.readFileSync(envPath, 'utf-8');
      }
      
      const lines = content.split('\n');
      const newLines = [];
      let found = false;
      
      for (const line of lines) {
        if (line.startsWith(key + '=')) {
          newLines.push(`${key}=${value}`);
          found = true;
        } else if (line.trim()) {
          newLines.push(line);
        }
      }
      
      if (!found) {
        newLines.push(`${key}=${value}`);
      }
      
      fs.writeFileSync(envPath, newLines.join('\n'), 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('delete-env-variable', (_, hermesPath, key) => {
    try {
      const envPath = path.join(hermesPath, '.env');
      if (!fs.existsSync(envPath)) {
        return { success: true };
      }
      
      let content = fs.readFileSync(envPath, 'utf-8');
      const lines = content.split('\n').filter(line => !line.startsWith(key + '='));
      fs.writeFileSync(envPath, lines.join('\n'), 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Export helpers for other modules
  return { getHermesConfig, saveHermesConfig, getEnvFile, saveEnvFile, getApiKeyEnvVar, hasApiKeyConfigured };
}

module.exports = { register };