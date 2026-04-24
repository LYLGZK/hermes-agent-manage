// Checkpoints IPC module — 检查点管理

function register(ipcMain, deps) {
  const { path, fs, detectHermesPath, addOperationLog } = deps;

  function getCheckpoints() {
    const hermesPath = detectHermesPath();
    if (!hermesPath) return [];

    const checkpointsPath = path.join(hermesPath, 'checkpoints');
    if (!fs.existsSync(checkpointsPath)) return [];

    const checkpoints = [];

    try {
      const entries = fs.readdirSync(checkpointsPath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          try {
            const cpPath = path.join(checkpointsPath, entry.name);
            const stats = fs.statSync(cpPath);

            // 读取检查点元数据
            let metadata = {};
            const metaPath = path.join(cpPath, 'metadata.json');
            if (fs.existsSync(metaPath)) {
              try {
                metadata = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
              } catch (e) {}
            }

            checkpoints.push({
              id: entry.name,
              name: metadata.name || entry.name,
              description: metadata.description || '',
              path: cpPath,
              createdAt: stats.birthtime.toISOString(),
              size: getDirSize(cpPath),
              ...metadata,
            });
          } catch (e) {
            console.error('Failed to read checkpoint:', entry.name, e.message);
          }
        }
      }

      // 按创建时间倒序
      checkpoints.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } catch (error) {
      console.error('Failed to get checkpoints:', error.message);
    }

    return checkpoints;
  }

  function getDirSize(dirPath) {
    let size = 0;
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isFile()) {
          size += fs.statSync(fullPath).size;
        } else if (entry.isDirectory()) {
          size += getDirSize(fullPath);
        }
      }
    } catch (e) {}
    return size;
  }

  // IPC Handlers
  ipcMain.handle('get-checkpoints', () => {
    try {
      return { success: true, checkpoints: getCheckpoints() };
    } catch (error) {
      console.error('[IPC] get-checkpoints error:', error.message);
      return { success: false, error: error.message, checkpoints: [] };
    }
  });

  ipcMain.handle('create-checkpoint', (_, name, description) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const checkpointsPath = path.join(hermesPath, 'checkpoints');
      if (!fs.existsSync(checkpointsPath)) {
        fs.mkdirSync(checkpointsPath, { recursive: true });
      }

      const cpId = `cp_${Date.now()}`;
      const cpPath = path.join(checkpointsPath, cpId);
      fs.mkdirSync(cpPath, { recursive: true });

      const metadata = {
        name: name || cpId,
        description: description || '',
        createdAt: new Date().toISOString(),
      };
      fs.writeFileSync(path.join(cpPath, 'metadata.json'), JSON.stringify(metadata, null, 2), 'utf-8');

      addOperationLog({
        actionType: 'create', targetType: 'checkpoint', targetId: cpId,
        targetName: metadata.name, afterValue: metadata,
        details: `检查点 ${metadata.name} 已创建`,
      });

      return { success: true, checkpoint: { id: cpId, ...metadata } };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('restore-checkpoint', (_, checkpointId) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const cpPath = path.join(hermesPath, 'checkpoints', checkpointId);
      if (!fs.existsSync(cpPath)) return { success: false, error: 'Checkpoint not found' };

      // 查找 snapshot.json 获取恢复信息
      const snapshotFile = path.join(cpPath, 'snapshot.json');
      if (!fs.existsSync(snapshotFile)) {
        return { success: false, error: '快照文件不存在，无法恢复' };
      }

      const snapshot = JSON.parse(fs.readFileSync(snapshotFile, 'utf-8'));
      // 更新元数据标记为已恢复
      const metaFile = path.join(cpPath, 'metadata.json');
      let meta = {};
      if (fs.existsSync(metaFile)) {
        try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf-8')); } catch (e) {}
      }
      meta.status = 'restored';
      meta.restoredAt = new Date().toISOString();
      fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2), 'utf-8');

      addOperationLog({
        actionType: 'update', targetType: 'other', targetId: checkpointId,
        targetName: checkpointId, beforeValue: null, afterValue: { status: 'restored' },
        details: `检查点 ${checkpointId} 已恢复`,
      });

      return { success: true, snapshot };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('get-checkpoint-detail', (_, checkpointId) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const cpPath = path.join(hermesPath, 'checkpoints', checkpointId);
      if (!fs.existsSync(cpPath)) return { success: false, error: 'Checkpoint not found' };

      // 获取文件列表
      const files = [];
      const walkDir = (dir, relativePath = '') => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith('.')) continue;
          const fullPath = path.join(dir, entry.name);
          const relPath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
          if (entry.isFile()) {
            const stats = fs.statSync(fullPath);
            files.push({
              name: entry.name, path: fullPath, relativePath: relPath,
              size: stats.size, modifiedAt: stats.mtime.toISOString(),
            });
          } else if (entry.isDirectory()) {
            walkDir(fullPath, relPath);
          }
        }
      };
      walkDir(cpPath);

      // 读取元数据
      let meta = {};
      const metaFile = path.join(cpPath, 'metadata.json');
      if (fs.existsSync(metaFile)) {
        try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf-8')); } catch (e) {}
      }

      // 读取快照
      let snapshot = null;
      const snapshotFile = path.join(cpPath, 'snapshot.json');
      if (fs.existsSync(snapshotFile)) {
        try { snapshot = JSON.parse(fs.readFileSync(snapshotFile, 'utf-8')); } catch (e) {}
      }

      return { success: true, files, meta, snapshot };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('delete-checkpoint', (_, checkpointId) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const cpPath = path.join(hermesPath, 'checkpoints', checkpointId);
      if (!fs.existsSync(cpPath)) {
        return { success: false, error: 'Checkpoint not found' };
      }

      fs.rmSync(cpPath, { recursive: true, force: true });

      addOperationLog({
        actionType: 'delete', targetType: 'checkpoint', targetId: checkpointId,
        details: `检查点 ${checkpointId} 已删除`,
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
