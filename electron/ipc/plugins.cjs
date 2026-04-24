// Plugins IPC module — 插件管理

function register(ipcMain, deps) {
  const { path, fs, os, detectHermesPath, addOperationLog, parseSimpleYaml } = deps;

  // 获取插件列表 — 扫描 ~/.hermes/plugins/ 目录下的 plugin.yaml
  function getPlugins() {
    const plugins = [];

    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return plugins;

      const pluginsDir = path.join(hermesPath, 'plugins');
      if (!fs.existsSync(pluginsDir)) return plugins;

      // 读取 config.yaml 中 disabled 列表
      let disabledSet = new Set();
      try {
        const configPath = path.join(hermesPath, 'config.yaml');
        if (fs.existsSync(configPath)) {
          const configContent = fs.readFileSync(configPath, 'utf-8');
          const disabledMatch = configContent.match(/disabled:\s*\[([^\]]*)\]/);
          if (disabledMatch && disabledMatch[1]) {
            disabledMatch[1].split(',').forEach(item => {
              const name = item.trim().replace(/^['"]|['"]$/g, '');
              if (name) disabledSet.add(name);
            });
          }
        }
      } catch (e) { /* ignore */ }

      // 递归扫描插件目录（支持嵌套如 memory/retaindb）
      function scanPluginDir(dir, depth) {
        if (depth > 2) return;
        if (!fs.existsSync(dir)) return;

        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
          const fullPath = path.join(dir, entry.name);
          if (!entry.isDirectory()) continue;

          const yamlPath = path.join(fullPath, 'plugin.yaml');
          const ymlPath = path.join(fullPath, 'plugin.yml');

          if (fs.existsSync(yamlPath) || fs.existsSync(ymlPath)) {
            try {
              const yamlContent = fs.readFileSync(fs.existsSync(yamlPath) ? yamlPath : ymlPath, 'utf-8');
              const data = parseSimpleYaml(yamlContent);
              const name = data.name || entry.name;
              const isDisabled = disabledSet.has(name);
              plugins.push({
                name, version: data.version || '', description: data.description || '',
                source: data.source || 'user', enabled: !isDisabled,
                path: fullPath, tools: 0,
                hooks: Array.isArray(data.provides_hooks || data.hooks) ? (data.provides_hooks || data.hooks).length : 0,
                commands: 0, error: isDisabled ? 'disabled via config' : null,
                providesTools: data.provides_tools || [],
                providesHooks: data.provides_hooks || data.hooks || [],
                author: data.author || '', requiresEnv: data.requires_env || [],
              });
            } catch (e) {
              plugins.push({
                name: entry.name, version: '', description: '', source: 'user',
                enabled: false, path: fullPath, tools: 0, hooks: 0, commands: 0,
                error: `解析 plugin.yaml 失败: ${e.message}`,
              });
            }
          } else {
            scanPluginDir(fullPath, depth + 1);
          }
        }
      }

      scanPluginDir(pluginsDir, 0);

      // 也扫描 hermes-agent/plugins/ (内置插件)
      const agentPluginsDir = path.join(hermesPath, 'hermes-agent', 'plugins');
      if (fs.existsSync(agentPluginsDir) && agentPluginsDir !== pluginsDir) {
        scanPluginDir(agentPluginsDir, 0);
      }
    } catch (error) {
      console.error('[Plugins] Error:', error.message);
    }

    return plugins;
  }

  // IPC Handlers
  ipcMain.handle('list-plugins', () => {
    try {
      const plugins = getPlugins();
      return { success: true, plugins };
    } catch (error) {
      console.error('[IPC] list-plugins error:', error.message);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('enable-plugin', (_, name) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const configPath = path.join(hermesPath, 'config.yaml');
      if (!fs.existsSync(configPath)) return { success: false, error: 'config.yaml not found' };

      let content = fs.readFileSync(configPath, 'utf-8');
      const disabledMatch = content.match(/disabled:\s*\[([^\]]*)\]/);
      if (disabledMatch) {
        const items = disabledMatch[1]
          .split(',')
          .map(i => i.trim().replace(/^['"]|['"]$/g, ''))
          .filter(i => i && i !== name);
        const newList = items.map(i => `'${i}'`).join(', ');
        content = content.replace(/disabled:\s*\[[^\]]*\]/, `disabled: [${newList}]`);
        fs.writeFileSync(configPath, content, 'utf-8');
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('disable-plugin', (_, name) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const configPath = path.join(hermesPath, 'config.yaml');
      let content = '';
      if (fs.existsSync(configPath)) {
        content = fs.readFileSync(configPath, 'utf-8');
      }

      const disabledMatch = content.match(/disabled:\s*\[([^\]]*)\]/);
      if (disabledMatch) {
        const items = disabledMatch[1]
          .split(',')
          .map(i => i.trim().replace(/^['"]|['"]$/g, ''))
          .filter(i => i);
        if (!items.includes(name)) { items.push(name); }
        const newList = items.map(i => `'${i}'`).join(', ');
        content = content.replace(/disabled:\s*\[[^\]]*\]/, `disabled: [${newList}]`);
      } else {
        if (content.includes('plugins:')) {
          content = content.replace(/plugins:/, `plugins:\n  disabled: ['${name}']`);
        } else {
          content += `\nplugins:\n  disabled: ['${name}']\n`;
        }
      }

      fs.writeFileSync(configPath, content, 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('install-plugin', async (_, identifier) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      let cmd;
      if (identifier.startsWith('git+') || identifier.startsWith('http')) {
        cmd = `pip install "${identifier}"`;
      } else if (identifier.startsWith('/') || identifier.startsWith('./') || identifier.startsWith('~')) {
        const pluginsDir = path.join(hermesPath, 'plugins');
        if (!fs.existsSync(pluginsDir)) fs.mkdirSync(pluginsDir, { recursive: true });
        const srcPath = identifier.replace(/^~/, os.homedir());
        const pluginName = path.basename(srcPath);
        const destPath = path.join(pluginsDir, pluginName);
        if (fs.existsSync(destPath)) {
          return { success: false, error: `插件目录已存在: ${pluginName}` };
        }
        fs.cpSync(srcPath, destPath, { recursive: true });
        return { success: true, message: `插件 "${pluginName}" 已从本地安装` };
      } else {
        cmd = `pip install "${identifier}"`;
      }

      const result = await new Promise((resolve) => {
        const proc = require('child_process').spawn('sh', ['-c', cmd], { timeout: 120000 });
        let stdout = '', stderr = '';
        proc.stdout.on('data', (d) => { stdout += d.toString(); });
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => { resolve({ code, stdout, stderr }); });
        proc.on('error', (err) => { resolve({ code: 1, stdout: '', stderr: err.message }); });
      });

      if (result.code === 0) {
        return { success: true, message: '插件安装成功' };
      } else {
        return { success: false, error: result.stderr || '安装失败' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('remove-plugin', async (_, name) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      // 先从 disabled 列表移除
      const configPath = path.join(hermesPath, 'config.yaml');
      if (fs.existsSync(configPath)) {
        let content = fs.readFileSync(configPath, 'utf-8');
        const disabledMatch = content.match(/disabled:\s*\[([^\]]*)\]/);
        if (disabledMatch) {
          const items = disabledMatch[1]
            .split(',')
            .map(i => i.trim().replace(/^['"]|['"]$/g, ''))
            .filter(i => i && i !== name);
          const newList = items.map(i => `'${i}'`).join(', ');
          content = content.replace(/disabled:\s*\[[^\]]*\]/, `disabled: [${newList}]`);
          fs.writeFileSync(configPath, content, 'utf-8');
        }
      }

      // 删除插件目录
      const possiblePaths = [
        path.join(hermesPath, 'plugins', name),
        path.join(hermesPath, 'hermes-agent', 'plugins', name),
      ];

      for (const pluginDir of possiblePaths) {
        if (fs.existsSync(pluginDir)) {
          fs.rmSync(pluginDir, { recursive: true, force: true });
          return { success: true };
        }
      }

      // 嵌套目录递归查找
      function findPluginDir(dir) {
        if (!fs.existsSync(dir)) return null;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (!entry.isDirectory() || entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
          const fullPath = path.join(dir, entry.name);
          if (entry.name === name && (fs.existsSync(path.join(fullPath, 'plugin.yaml')) || fs.existsSync(path.join(fullPath, 'plugin.yml')))) {
            return fullPath;
          }
          const found = findPluginDir(fullPath);
          if (found) return found;
        }
        return null;
      }

      const found = findPluginDir(path.join(hermesPath, 'plugins')) || findPluginDir(path.join(hermesPath, 'hermes-agent', 'plugins'));
      if (found) {
        fs.rmSync(found, { recursive: true, force: true });
        return { success: true };
      }

      return { success: false, error: `未找到插件目录: ${name}` };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('update-plugin', async (_, name) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const pipName = `hermes-plugin-${name}`;
      const cmd = `pip install --upgrade "${pipName}" 2>/dev/null || pip install --upgrade "${name}"`;

      const result = await new Promise((resolve) => {
        const proc = require('child_process').spawn('sh', ['-c', cmd], { timeout: 120000 });
        let stdout = '', stderr = '';
        proc.stdout.on('data', (d) => { stdout += d.toString(); });
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => { resolve({ code, stdout, stderr }); });
        proc.on('error', (err) => { resolve({ code: 1, stdout: '', stderr: err.message }); });
      });

      if (result.code === 0) {
        return { success: true, message: `插件 "${name}" 更新成功` };
      } else {
        return { success: false, error: result.stderr || '更新失败，可能是本地插件不支持 pip 更新' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
