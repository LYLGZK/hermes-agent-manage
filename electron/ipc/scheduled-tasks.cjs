// Scheduled Tasks IPC module — 定时任务管理

function register(ipcMain, deps) {
  const { path, fs, detectHermesPath, addOperationLog, writeFile } = deps;

  // 获取定时任务 — 从 hermes 安装目录的 cron/jobs.json 读取
  function getScheduledTasks() {
    const tasks = [];
    const hermesPath = detectHermesPath();

    if (hermesPath) {
      const cronJobsPath = path.join(hermesPath, 'cron', 'jobs.json');
      if (fs.existsSync(cronJobsPath)) {
        try {
          const content = fs.readFileSync(cronJobsPath, 'utf-8');
          const data = JSON.parse(content);
          const jobs = data.jobs || [];
          for (const job of jobs) {
            tasks.push({
              id: job.id, name: job.name,
              description: job.prompt ? (job.prompt.length > 100 ? job.prompt.substring(0, 100) + '...' : job.prompt) : '',
              type: 'cron', schedule: job.schedule?.expr || job.schedule_display || '',
              enabled: job.enabled, command: job.prompt || '',
              script: job.script || '', skills: job.skills || [],
              model: job.model || null, provider: job.provider || null,
              state: job.state || 'scheduled',
              createdAt: job.created_at || '', updatedAt: data.updated_at || '',
              lastRun: job.last_run_at || '', nextRun: job.next_run_at || '',
              lastStatus: job.last_status || null, lastError: job.last_error || null,
              repeat: job.repeat || { times: null, completed: 0 },
              deliver: job.deliver || 'local',
              pausedAt: job.paused_at || null, pausedReason: job.paused_reason || null,
            });
          }
        } catch (e) {
          console.error('Failed to read cron jobs:', e.message);
        }
      }

      // 检查自动化配置
      const automationsPath = path.join(hermesPath, 'automations');
      if (fs.existsSync(automationsPath)) {
        const automationFiles = fs.readdirSync(automationsPath);
        for (const file of automationFiles) {
          if (file.endsWith('.toml')) {
            const filePath = path.join(automationsPath, file);
            const stats = fs.statSync(filePath);
            tasks.push({
              id: path.basename(file, '.toml'), name: file.replace('.toml', ''),
              type: 'automation', path: filePath, enabled: true,
              createdAt: stats.mtime.toISOString(),
            });
          }
        }
      }

      // 检查 workflows 配置
      const workflowsPath = path.join(hermesPath, 'workflows');
      if (fs.existsSync(workflowsPath)) {
        const workflowFiles = fs.readdirSync(workflowsPath);
        for (const file of workflowFiles) {
          if (file.endsWith('.yaml') || file.endsWith('.yml')) {
            const filePath = path.join(workflowsPath, file);
            const stats = fs.statSync(filePath);
            tasks.push({
              id: path.basename(file, path.extname(file)), name: file,
              type: 'workflow', path: filePath, enabled: true,
              createdAt: stats.mtime.toISOString(),
            });
          }
        }
      }
    }

    return tasks;
  }

  // IPC Handlers
  ipcMain.handle('get-scheduled-tasks', () => {
    return getScheduledTasks();
  });

  ipcMain.handle('save-scheduled-task', (_, task) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const cronJobsPath = path.join(hermesPath, 'cron', 'jobs.json');
    let data = { jobs: [], updated_at: new Date().toISOString() };

    if (fs.existsSync(cronJobsPath)) {
      try {
        data = JSON.parse(fs.readFileSync(cronJobsPath, 'utf-8'));
        if (!data.jobs) data.jobs = [];
      } catch (e) {
        data = { jobs: [], updated_at: new Date().toISOString() };
      }
    }

    const jobData = {
      id: task.id || Date.now().toString().slice(-12),
      name: task.name, prompt: task.command || task.prompt || '',
      skills: task.skills || [], skill: task.skill || null,
      model: task.model || null, provider: task.provider || null,
      base_url: task.base_url || null, script: task.script || null,
      schedule: { kind: 'cron', expr: task.schedule || task.schedulePreset || '0 * * * *', display: task.schedule || task.schedulePreset || '0 * * * *' },
      schedule_display: task.schedule || task.schedulePreset || '0 * * * *',
      repeat: task.repeat || { times: null, completed: 0 },
      enabled: task.enabled !== undefined ? task.enabled : true,
      state: task.state || 'scheduled',
      paused_at: task.pausedAt || null, paused_reason: task.pausedReason || null,
      created_at: task.createdAt || new Date().toISOString(),
      next_run_at: task.nextRun || null, last_run_at: task.lastRun || null,
      last_status: task.lastStatus || null, last_error: task.lastError || null,
      last_delivery_error: null, deliver: task.deliver || 'local',
      origin: task.origin || null,
    };

    const index = data.jobs.findIndex(j => j.id === task.id);
    if (index >= 0) {
      data.jobs[index] = { ...data.jobs[index], ...jobData };
    } else {
      data.jobs.push(jobData);
    }
    data.updated_at = new Date().toISOString();

    const cronDir = path.join(hermesPath, 'cron');
    if (!fs.existsSync(cronDir)) {
      fs.mkdirSync(cronDir, { recursive: true });
    }

    const result = writeFile(cronJobsPath, JSON.stringify(data, null, 2));
    if (result.success) {
      addOperationLog({
        actionType: index >= 0 ? 'update' : 'create', targetType: 'scheduled_task',
        targetId: jobData.id, targetName: task.name,
        beforeValue: index >= 0 ? data.jobs[index] : null, afterValue: jobData,
        details: `定时任务 ${task.name} 已${index >= 0 ? '更新' : '创建'}`,
      });
    }
    return result;
  });

  ipcMain.handle('delete-scheduled-task', (_, taskId) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const cronJobsPath = path.join(hermesPath, 'cron', 'jobs.json');
    if (!fs.existsSync(cronJobsPath)) return { success: false, error: 'Cron jobs file not found' };

    try {
      const content = fs.readFileSync(cronJobsPath, 'utf-8');
      const data = JSON.parse(content);
      const jobs = data.jobs || [];
      const job = jobs.find(j => j.id === taskId);

      const newJobs = jobs.filter(j => j.id !== taskId);
      data.jobs = newJobs;
      data.updated_at = new Date().toISOString();
      fs.writeFileSync(cronJobsPath, JSON.stringify(data, null, 2));

      if (job) {
        addOperationLog({
          actionType: 'delete', targetType: 'scheduled_task', targetId: taskId,
          targetName: job.name, beforeValue: job, afterValue: null,
          details: `定时任务 ${job.name} 已删除`, rollbackAvailable: true,
        });
      }

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('toggle-scheduled-task', (_, taskId, enabled) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const cronJobsPath = path.join(hermesPath, 'cron', 'jobs.json');
    if (!fs.existsSync(cronJobsPath)) return { success: false, error: 'Cron jobs file not found' };

    try {
      const content = fs.readFileSync(cronJobsPath, 'utf-8');
      const data = JSON.parse(content);
      const job = (data.jobs || []).find(j => j.id === taskId);

      if (job) {
        job.enabled = enabled;
        data.updated_at = new Date().toISOString();
        fs.writeFileSync(cronJobsPath, JSON.stringify(data, null, 2));
        return { success: true };
      }

      return { success: false, error: 'Task not found' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
