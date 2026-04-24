// Agents IPC module — Agent CRUD 操作

function register(ipcMain, deps) {
  const { path, fs, detectHermesPath, addOperationLog } = deps;

  // 获取 Agents 列表
  function getAgents() {
    const agents = [];

    try {
      const hermesPath = detectHermesPath();
      if (hermesPath) {
        // 检查 agents 目录
        const agentsPath = path.join(hermesPath, 'agents');
        if (fs.existsSync(agentsPath)) {
          const agentDirs = fs.readdirSync(agentsPath, { withFileTypes: true });
          for (const dir of agentDirs) {
            if (dir.isDirectory()) {
              try {
                const agentPath = path.join(agentsPath, dir.name);
                const configPath = path.join(agentPath, 'config.json');
                let config = { name: dir.name, description: '' };

                if (fs.existsSync(configPath)) {
                  try { config = JSON.parse(fs.readFileSync(configPath, 'utf-8')); } catch (e) {}
                }

                agents.push({
                  id: dir.name, name: config.name || dir.name,
                  description: config.description || '', path: agentPath,
                  configPath, enabled: true,
                });
              } catch (e) {
                console.error('Failed to read agent dir:', dir.name, e.message);
              }
            }
          }
        }

        // 检查预设 agents
        const presetsPath = path.join(hermesPath, 'presets', 'agents');
        if (fs.existsSync(presetsPath)) {
          const presetFiles = fs.readdirSync(presetsPath);
          for (const file of presetFiles) {
            if (file.endsWith('.json') || file.endsWith('.yaml')) {
              try {
                const filePath = path.join(presetsPath, file);
                let config = {};
                try {
                  const content = fs.readFileSync(filePath, 'utf-8');
                  config = file.endsWith('.json') ? JSON.parse(content) : {};
                } catch (e) {}

                agents.push({
                  id: `preset-${path.basename(file, path.extname(file))}`,
                  name: config.name || file, description: config.description || '预设 Agent',
                  path: filePath, configPath: filePath, enabled: true, isPreset: true,
                });
              } catch (e) {
                console.error('Failed to read preset agent file:', file, e.message);
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to get agents:', error.message);
    }

    return agents;
  }

  // IPC Handlers
  ipcMain.handle('get-agents', () => {
    try {
      return getAgents();
    } catch (error) {
      console.error('[IPC] get-agents error:', error.message);
      return [];
    }
  });

  ipcMain.handle('save-agent', async (_, agent) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const agentsPath = path.join(hermesPath, 'agents', agent.id);
    if (!fs.existsSync(agentsPath)) {
      fs.mkdirSync(agentsPath, { recursive: true });
    }

    const configPath = path.join(agentsPath, 'config.json');
    let beforeContent = null;

    if (fs.existsSync(configPath)) {
      beforeContent = fs.readFileSync(configPath, 'utf-8');
    }

    fs.writeFileSync(configPath, JSON.stringify(agent, null, 2));

    addOperationLog({
      actionType: agent.id ? 'update' : 'create', targetType: 'agent',
      targetId: agent.id, targetName: agent.name,
      beforeValue: beforeContent ? JSON.parse(beforeContent) : null, afterValue: agent,
      details: `Agent ${agent.name} 已${agent.id ? '更新' : '创建'}`,
    });

    return { success: true, beforeContent };
  });

  ipcMain.handle('delete-agent', async (_, agentId) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const agentPath = path.join(hermesPath, 'agents', agentId);
    if (!fs.existsSync(agentPath)) {
      return { success: false, error: 'Agent not found' };
    }

    const configPath = path.join(agentPath, 'config.json');
    let config = null;
    if (fs.existsSync(configPath)) {
      config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }

    fs.rmSync(agentPath, { recursive: true });

    addOperationLog({
      actionType: 'delete', targetType: 'agent', targetId: agentId,
      targetName: config?.name || agentId, beforeValue: config, afterValue: null,
      details: `Agent ${config?.name || agentId} 已删除`, rollbackAvailable: true,
    });

    return { success: true, deletedConfig: config };
  });
}

module.exports = { register };
