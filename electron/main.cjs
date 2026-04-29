// main.cjs — 入口文件：只负责创建窗口、初始化数据库、注册所有 IPC 模块

const { app, BrowserWindow, shell } = require('electron');

// 忽略 SSL 证书错误（解决 net.fetch 抓取文档时的 SSL handshake 失败）
app.commandLine.appendSwitch('ignore-certificate-errors');
// 禁用硬件加速，避免 GPU mailbox/shared image 渲染错误
app.disableHardwareAcceleration();
const path = require('path');
const fs = require('fs');
const os = require('os');
const yaml = require('js-yaml');

// 导入 IPC 模块
const databaseModule = require('./ipc/database.cjs');
const hermesPathModule = require('./ipc/hermes-path.cjs');
const configModule = require('./ipc/config.cjs');
const sessionsModule = require('./ipc/sessions.cjs');
const utilsModule = require('./ipc/utils.cjs');
const modelsModule = require('./ipc/models.cjs');
const agentsModule = require('./ipc/agents.cjs');
const memoriesModule = require('./ipc/memories.cjs');
const scheduledTasksModule = require('./ipc/scheduled-tasks.cjs');
const pluginsModule = require('./ipc/plugins.cjs');
const checkpointsModule = require('./ipc/checkpoints.cjs');
const chatModule = require('./ipc/chat.cjs');
const learnCenterModule = require('./ipc/learn-center.cjs');
const commandsModule = require('./ipc/commands.cjs');
const skillsModule = require('./ipc/skills.cjs');
const logsModule = require('./ipc/logs.cjs');
const toolsModule = require('./ipc/tools.cjs');

// ============== 共享依赖 ==============

// 检测 Hermes 路径（共享给所有模块）
function detectHermesPath() {
  const home = os.homedir();
  const possiblePaths = [
    path.join(home, '.hermes'),
    path.join(home, 'hermes'),
    path.join(home, '.config', 'hermes'),
    '/opt/hermes',
    '/usr/local/hermes',
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

// 文件操作辅助（共享给模块）
function writeFile(filePath, content) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) { fs.mkdirSync(dir, { recursive: true }); }
    let beforeContent = null;
    if (fs.existsSync(filePath)) { beforeContent = fs.readFileSync(filePath, 'utf-8'); }
    fs.writeFileSync(filePath, content, 'utf-8');
    return { success: true, beforeContent };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============== 初始化 ==============

// 初始化数据库
const { initDatabase, getDb, getSQL, addOperationLog, getOperationLogs, deleteOperationLog, clearOldLogs } = databaseModule;

// ============== 创建主窗口 ==============

let mainWindow;

function createWindow() {
  const preloadPath = path.join(__dirname, 'preload.cjs');

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    title: 'Hermes Manager',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: preloadPath,
    },
  });

  // 监听页面加载完成
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.executeJavaScript('typeof window.electronAPI').then(result => {
      console.log('[Main] window.electronAPI type:', result);
    }).catch(err => {
      console.error('[Main] Error checking electronAPI:', err);
    });
  });

  // 监听渲染进程崩溃
  mainWindow.webContents.on('render-process-gone', (event, details) => {
    console.error('[Main] Render process gone:', details);
  });

  // 监听加载失败
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('[Main] Failed to load:', errorCode, errorDescription);
  });

  // 监听 iframe 子帧加载完成 — 隐藏 VitePress 文档的顶部导航和左侧菜单，只留正文
  mainWindow.webContents.on('did-frame-finish-load', (event, url, isMainFrame) => {
    if (!isMainFrame && url.includes('hermes-agent.nousresearch.com')) {
      mainWindow.webContents.insertCSS(`
        /* 隐藏顶部导航栏 */
        .VPNav { display: none !important; }
        /* 隐藏左侧边栏 */
        .VPSidebar { display: none !important; }
        /* 隐藏本地导航栏（上一页/下一页那行） */
        .VPLocalNav { display: none !important; }
        /* 内容区去掉顶部和左侧偏移 */
        .VPContent { padding-top: 0 !important; padding-left: 0 !important; }
        /* 文档容器撑满 */
        .VPDoc { padding-top: 24px !important; }
        .VPDoc .container { max-width: 100% !important; }
        .VPDoc .content { max-width: 100% !important; padding: 0 32px !important; }
        .VPDoc .content-container { max-width: 100% !important; }
        /* 隐藏右侧大纲目录 */
        .VPDoc .aside { display: none !important; }
      `).catch(() => {});
    }
  });

  // 开发模式加载本地服务器
  if (process.env.NODE_ENV === 'development' || process.argv.includes('--dev')) {
    mainWindow.loadURL('http://localhost:3005');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// ============== 注册所有 IPC 模块 ==============

function registerAllIPC() {
  const { ipcMain } = require('electron');

  // 公共依赖
  const commonDeps = { path, fs, os, yaml, detectHermesPath, addOperationLog, writeFile, shell };
  const dbDeps = { ...commonDeps, getDb, getSQL };

  // 1. Hermes 路径 & 文件操作
  hermesPathModule.register(ipcMain, {
    ...commonDeps,
    readFile(filePath) {
      try {
        if (!fs.existsSync(filePath)) return { success: false, error: 'File not found' };
        return { success: true, content: fs.readFileSync(filePath, 'utf-8') };
      } catch (error) { return { success: false, error: error.message }; }
    },
    openInEditor(filePath) {
      try { shell.openPath(filePath); return { success: true }; }
      catch (error) { return { success: false, error: error.message }; }
    },
    listDirectory(dirPath) {
      try {
        if (!fs.existsSync(dirPath)) return { success: false, error: 'Directory not found' };
        const items = fs.readdirSync(dirPath, { withFileTypes: true });
        const result = items.map(item => {
          const fullPath = path.join(dirPath, item.name);
          const stats = fs.statSync(fullPath);
          return {
            name: item.name, path: fullPath, isDirectory: item.isDirectory(),
            size: stats.size, modifiedAt: stats.mtime.toISOString(),
          };
        });
        return { success: true, files: result };
      } catch (error) { return { success: false, error: error.message }; }
    },
  });

  // 2. 数据库 — 操作日志相关 IPC（init 已在 app.whenReady 中调用）
  databaseModule.register(ipcMain, dbDeps);

  // 3. 配置 — 返回 config helpers 给其他模块使用
  const configHelpers = configModule.register(ipcMain, commonDeps);

  // 4. Sessions
  sessionsModule.register(ipcMain, { ...commonDeps, getHermesConfig: configHelpers.getHermesConfig });

  // 5. Models & Channels & Providers
  modelsModule.register(ipcMain, {
    ...commonDeps,
    getHermesConfig: configHelpers.getHermesConfig,
    saveHermesConfig: configHelpers.saveHermesConfig,
    getEnvFile: configHelpers.getEnvFile,
    saveEnvFile: configHelpers.saveEnvFile,
    getApiKeyEnvVar: configHelpers.getApiKeyEnvVar,
    hasApiKeyConfigured: configHelpers.hasApiKeyConfigured,
  });

  // 6. Agents
  agentsModule.register(ipcMain, commonDeps);

  // 7. Memories
  memoriesModule.register(ipcMain, commonDeps);

  // 8. Scheduled Tasks
  scheduledTasksModule.register(ipcMain, { ...commonDeps, writeFile });

  // 9. Plugins
  pluginsModule.register(ipcMain, { ...commonDeps, parseSimpleYaml: utilsModule.parseSimpleYaml });

  // 10. Checkpoints
  checkpointsModule.register(ipcMain, commonDeps);

  // 11. Chat
  chatModule.register(ipcMain, { ...commonDeps, getEnvFile: configHelpers.getEnvFile });

  // 12. Learn Center
  learnCenterModule.register(ipcMain, commonDeps);

  // 13. Commands
  commandsModule.register(ipcMain, commonDeps);

  // 14. Skills
  skillsModule.register(ipcMain, { path, fs, yaml });

  // 15. Logs
  logsModule.register(ipcMain, { path, fs });

  // 16. Tools
  toolsModule.register(ipcMain, { ...commonDeps, parseSimpleYaml: utilsModule.parseSimpleYaml });
}

// ============== 应用生命周期 ==============

app.whenReady().then(async () => {
  await initDatabase({ path, fs, app });
  registerAllIPC();
  createWindow();

  // 定时清理旧日志（每天）
  setInterval(() => clearOldLogs(30), 24 * 60 * 60 * 1000);
});

app.on('window-all-quit', () => {
  const db = getDb();
  if (db && db.close) { db.close(); }
  if (process.platform !== 'darwin') { app.quit(); }
});
