// Hermes path IPC module — detect Hermes path, file operations, directory listing

function register(ipcMain, deps) {
  const { path, fs, os, shell, detectHermesPath } = deps;

  // 读取文件内容
  function readFile(filePath) {
    try {
      if (!fs.existsSync(filePath)) {
        return { success: false, error: 'File not found' };
      }
      const content = fs.readFileSync(filePath, 'utf-8');
      return { success: true, content };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // 写入文件内容
  function writeFile(filePath, content) {
    try {
      // 确保目录存在
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      // 先读取原内容用于日志
      let beforeContent = null;
      if (fs.existsSync(filePath)) {
        beforeContent = fs.readFileSync(filePath, 'utf-8');
      }
      
      fs.writeFileSync(filePath, content, 'utf-8');
      
      return { success: true, beforeContent };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // 打开文件在编辑器中
  function openInEditor(filePath) {
    try {
      shell.openPath(filePath);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // 列出目录
  function listDirectory(dirPath) {
    try {
      if (!fs.existsSync(dirPath)) {
        return { success: false, error: 'Directory not found' };
      }
      
      const items = fs.readdirSync(dirPath, { withFileTypes: true });
      const result = items.map(item => {
        const fullPath = path.join(dirPath, item.name);
        const stats = fs.statSync(fullPath);
        return {
          name: item.name,
          path: fullPath,
          isDirectory: item.isDirectory(),
          size: stats.size,
          modifiedAt: stats.mtime.toISOString(),
        };
      });
      
      return { success: true, files: result };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Hermes 路径
  ipcMain.handle('detect-hermes-path', () => {
    console.log('[IPC] detect-hermes-path called');
    const result = detectHermesPath();
    console.log('[IPC] detect-hermes-path result:', result);
    return result;
  });

  // 文件操作
  ipcMain.handle('read-file', (_, filePath) => {
    return readFile(filePath);
  });

  ipcMain.handle('write-file', (_, filePath, content) => {
    return writeFile(filePath, content);
  });

  ipcMain.handle('open-in-editor', (_, filePath) => {
    return openInEditor(filePath);
  });

  ipcMain.handle('list-directory', (_, dirPath) => {
    return listDirectory(dirPath);
  });
}

module.exports = { register };