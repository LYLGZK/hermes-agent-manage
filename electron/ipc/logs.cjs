// Logs IPC module — 日志列表

function register(ipcMain, deps) {
  const { path, fs } = deps;

  ipcMain.handle('list-logs', (_, hermesPath) => {
    try {
      const logsPath = path.join(hermesPath, 'logs');
      if (!fs.existsSync(logsPath)) {
        return { success: true, logs: [] };
      }

      const files = fs.readdirSync(logsPath)
        .filter(f => f.endsWith('.log') || f.endsWith('.txt'))
        .map(f => {
          const filePath = path.join(logsPath, f);
          const stats = fs.statSync(filePath);
          return {
            id: f,
            name: f,
            path: filePath,
            size: stats.size,
            modifiedAt: stats.mtime.toISOString(),
          };
        });

      return { success: true, logs: files };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
