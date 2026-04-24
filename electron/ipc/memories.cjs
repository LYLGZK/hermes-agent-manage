// Memories IPC module — Memory CRUD 操作

function register(ipcMain, deps) {
  const { path, fs, detectHermesPath, addOperationLog } = deps;

  ipcMain.handle('get-memories', () => {
    console.log('[Hermes Manager] get-memories called');

    try {
      const memories = [];
      const hermesPath = detectHermesPath();
      console.log('[Hermes Manager] Detected hermesPath:', hermesPath);

      if (hermesPath) {
        const memoryPath = path.join(hermesPath, 'memories');
        console.log('[Hermes Manager] Checking memoryPath:', memoryPath, 'exists:', fs.existsSync(memoryPath));

        if (fs.existsSync(memoryPath)) {
          const files = fs.readdirSync(memoryPath);
          console.log('[Hermes Manager] Found files:', files);

          for (const file of files) {
            if (file.endsWith('.md') || file.endsWith('.txt')) {
              const filePath = path.join(memoryPath, file);
              const stats = fs.statSync(filePath);
              const content = fs.readFileSync(filePath, 'utf-8');

              memories.push({
                id: path.basename(file, path.extname(file)),
                name: file,
                type: file.toUpperCase().includes('USER') ? 'USER' : 'MEMORY',
                path: filePath, content,
                size: stats.size,
                createdAt: stats.birthtime.toISOString(),
                updatedAt: stats.mtime.toISOString(),
              });
            }
          }
        }
      }

      console.log('[Hermes Manager] Returning memories:', memories.length);
      return memories;
    } catch (error) {
      console.error('[Hermes Manager] get-memories error:', error);
      return [];
    }
  });

  ipcMain.handle('save-memory', async (_, memory) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const memoryDir = path.join(hermesPath, 'memories');
    if (!fs.existsSync(memoryDir)) {
      fs.mkdirSync(memoryDir, { recursive: true });
    }
    const memoryPath = path.join(memoryDir, memory.name);

    let beforeContent = null;
    if (fs.existsSync(memoryPath)) {
      beforeContent = fs.readFileSync(memoryPath, 'utf-8');
    }

    fs.writeFileSync(memoryPath, memory.content, 'utf-8');

    addOperationLog({
      actionType: memory.id ? 'update' : 'create', targetType: 'memory',
      targetId: memory.id, targetName: memory.name,
      beforeValue: beforeContent, afterValue: memory.content,
      details: `记忆文件 ${memory.name} 已${memory.id ? '更新' : '创建'}`,
    });

    return { success: true, beforeContent };
  });

  ipcMain.handle('delete-memory', async (_, memoryId, memoryName) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return { success: false, error: 'Hermes path not found' };

    const memoryPath = path.join(hermesPath, 'memories', memoryName);
    if (!fs.existsSync(memoryPath)) {
      return { success: false, error: 'Memory file not found' };
    }

    const beforeContent = fs.readFileSync(memoryPath, 'utf-8');
    fs.unlinkSync(memoryPath);

    addOperationLog({
      actionType: 'delete', targetType: 'memory', targetId: memoryId, targetName: memoryName,
      beforeValue: beforeContent, afterValue: null,
      details: `记忆文件 ${memoryName} 已删除`, rollbackAvailable: true,
    });

    return { success: true, beforeContent };
  });

  ipcMain.handle('rollback-operation', (_, logId) => {
    // 获取日志记录 — 需要从 database 模块获取
    // 这里简化处理，memory 回滚由上层处理
    return { success: false, error: 'Use rollback from database module' };
  });
}

module.exports = { register };
