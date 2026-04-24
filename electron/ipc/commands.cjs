// Commands IPC module — 命令列表与执行

function register(ipcMain, deps) {
  const { path, detectHermesPath } = deps;

  // 获取 Hermes 命令列表
  ipcMain.handle('get-commands', () => {
    // Hermes 支持的命令列表（从 hermes_cli/commands.py 提取）
    const commands = [
      // Session
      { name: '/new', description: '开始新会话', aliases: ['/reset'], category: 'Session' },
      { name: '/clear', description: '清屏并开始新会话', category: 'Session', cliOnly: true },
      { name: '/history', description: '显示对话历史', category: 'Session', cliOnly: true },
      { name: '/save', description: '保存当前对话', category: 'Session', cliOnly: true },
      { name: '/retry', description: '重试上一条消息', category: 'Session' },
      { name: '/undo', description: '撤销上一条用户/助手消息', category: 'Session' },
      { name: '/title', description: '设置会话标题', argsHint: '[name]', category: 'Session' },
      { name: '/branch', description: '分支当前会话', aliases: ['/fork'], argsHint: '[name]', category: 'Session' },
      { name: '/compress', description: '压缩对话上下文', argsHint: '[focus topic]', category: 'Session' },
      { name: '/rollback', description: '列出或恢复文件系统检查点', argsHint: '[number]', category: 'Session' },
      { name: '/snapshot', description: '创建或恢复状态快照', aliases: ['/snap'], argsHint: '[create|restore <id>|prune]', category: 'Session' },
      { name: '/stop', description: '停止所有后台进程', category: 'Session' },
      { name: '/background', description: '后台运行提示', aliases: ['/bg'], argsHint: '<prompt>', category: 'Session' },
      { name: '/btw', description: '临时性问题（不使用工具，不持久化）', argsHint: '<question>', category: 'Session' },
      { name: '/queue', description: '排队等待下一轮的提示', aliases: ['/q'], argsHint: '<prompt>', category: 'Session' },
      { name: '/status', description: '显示会话信息', category: 'Session' },
      { name: '/resume', description: '恢复之前的会话', argsHint: '[name]', category: 'Session' },

      // Configuration
      { name: '/config', description: '显示当前配置', category: 'Configuration', cliOnly: true },
      { name: '/model', description: '切换模型', argsHint: '[model] [--global]', category: 'Configuration' },
      { name: '/provider', description: '显示可用提供商', category: 'Configuration' },
      { name: '/personality', description: '设置预设人格', argsHint: '[name]', category: 'Configuration' },
      { name: '/yolo', description: '切换 YOLO 模式（跳过所有危险命令审批）', category: 'Configuration' },
      { name: '/reasoning', description: '管理推理级别和显示', argsHint: '[level|show|hide]', category: 'Configuration' },
      { name: '/fast', description: '切换快速模式', argsHint: '[normal|fast|status]', category: 'Configuration' },
      { name: '/voice', description: '切换语音模式', argsHint: '[on|off|tts|status]', category: 'Configuration' },

      // Tools & Skills
      { name: '/tools', description: '管理工具', argsHint: '[list|disable|enable] [name...]', category: 'Tools & Skills', cliOnly: true },
      { name: '/toolsets', description: '列出可用工具集', category: 'Tools & Skills', cliOnly: true },
      { name: '/skills', description: '搜索、安装、管理技能', argsHint: '[search|browse|inspect|install]', category: 'Tools & Skills', cliOnly: true },
      { name: '/cron', description: '管理定时任务', argsHint: '[list|add|create|edit|pause|resume|run|remove]', category: 'Tools & Skills', cliOnly: true },
      { name: '/reload', description: '重新加载 .env 变量', category: 'Tools & Skills' },
      { name: '/reload-mcp', description: '重新加载 MCP 服务器配置', aliases: ['/reload_mcp'], category: 'Tools & Skills' },
      { name: '/browser', description: '连接浏览器工具', argsHint: '[connect|disconnect|status]', category: 'Tools & Skills', cliOnly: true },
      { name: '/plugins', description: '列出已安装插件', category: 'Tools & Skills', cliOnly: true },

      // Info
      { name: '/help', description: '显示可用命令', category: 'Info' },
      { name: '/usage', description: '显示 token 使用量和速率限制', category: 'Info' },
      { name: '/insights', description: '显示使用洞察和分析', argsHint: '[days]', category: 'Info' },
      { name: '/platforms', description: '显示网关/消息平台状态', aliases: ['/gateway'], category: 'Info', cliOnly: true },
      { name: '/debug', description: '上传调试报告', category: 'Info' },
      { name: '/profile', description: '显示活跃配置名和主目录', category: 'Info' },

      // Exit
      { name: '/quit', description: '退出 CLI', aliases: ['/exit'], category: 'Exit', cliOnly: true },
    ];

    return { success: true, commands };
  });

  // 执行 Hermes 命令（通过 CLI）
  ipcMain.handle('execute-command', async (_, command) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) {
      return { success: false, error: 'Hermes 路径未找到' };
    }

    try {
      const { spawn } = require('child_process');
      const hermesCli = path.join(hermesPath, 'hermes-agent', 'hermes');

      // 构建命令参数
      const args = ['-c', command];

      console.log('[Command] Executing:', command);

      const result = await new Promise((resolve, reject) => {
        const proc = spawn(hermesCli, args, {
          cwd: hermesPath,
          env: { ...process.env, HERMES_HOME: hermesPath },
          timeout: 30000,
        });

        let stdout = '';
        let stderr = '';

        proc.stdout.on('data', (data) => {
          stdout += data.toString();
        });

        proc.stderr.on('data', (data) => {
          stderr += data.toString();
        });

        proc.on('close', (code) => {
          resolve({ code, stdout, stderr });
        });

        proc.on('error', (err) => {
          reject(err);
        });
      });

      if (result.code === 0) {
        return { success: true, response: result.stdout || '命令执行成功' };
      } else {
        return { success: false, error: result.stderr || `命令执行失败 (code: ${result.code})` };
      }
    } catch (error) {
      console.error('[Command] Error:', error.message);
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
