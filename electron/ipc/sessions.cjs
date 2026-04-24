// Sessions IPC module — list sessions, get session detail

function register(ipcMain, deps) {
  const { path, fs } = deps;

  ipcMain.handle('list-sessions', async (_, hermesPath) => {
    try {
      const dbPath = path.join(hermesPath, 'state.db');
      if (!fs.existsSync(dbPath)) {
        console.log('[IPC] state.db not found at:', dbPath);
        return { success: true, sessions: [] };
      }
      
      let sessions = [];
      
      // 使用 sql.js 读取 SQLite 数据库
      const initSqlJs = require('sql.js');
      const SQL = await initSqlJs.default();
      const dbBuffer = fs.readFileSync(dbPath);
      const db = new SQL.Database(dbBuffer);
      
      const result = db.exec(`
        SELECT id, source, title, started_at, ended_at, message_count, model
        FROM sessions
        ORDER BY started_at DESC
        LIMIT 100
      `);
      
      if (result.length > 0) {
        const columns = result[0].columns;
        sessions = result[0].values.map(row => {
          const obj = {};
          columns.forEach((col, i) => obj[col] = row[i]);
          return {
            id: obj.id,
            name: obj.title || obj.id,
            source: obj.source,
            model: obj.model,
            summary: obj.title,
            createdAt: new Date(obj.started_at * 1000).toISOString(),
            updatedAt: obj.ended_at ? new Date(obj.ended_at * 1000).toISOString() : new Date(obj.started_at * 1000).toISOString(),
            messageCount: obj.message_count || 0,
          };
        });
      }
      
      db.close();
      console.log('[IPC] Loaded', sessions.length, 'sessions from state.db');
      
      return { success: true, sessions };
    } catch (error) {
      console.error('[IPC] list-sessions error:', error.message);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('get-session-detail', async (_, hermesPath, sessionId) => {
    try {
      const dbPath = path.join(hermesPath, 'state.db');
      if (!fs.existsSync(dbPath)) {
        return { success: false, error: 'Database not found' };
      }
      
      let session = { id: sessionId, messages: [] };
      
      // 使用 sql.js 读取 SQLite 数据库
      const initSqlJs = require('sql.js');
      const SQL = await initSqlJs.default();
      const dbBuffer = fs.readFileSync(dbPath);
      const db = new SQL.Database(dbBuffer);
      
      // 获取会话信息
      const sessionResult = db.exec(`
        SELECT id, source, title, started_at, ended_at, message_count, model
        FROM sessions
        WHERE id = '${sessionId}'
      `);
      
      if (sessionResult.length > 0 && sessionResult[0].values.length > 0) {
        const columns = sessionResult[0].columns;
        const row = sessionResult[0].values[0];
        const obj = {};
        columns.forEach((col, i) => obj[col] = row[i]);
        
        session.name = obj.title || obj.id;
        session.source = obj.source;
        session.model = obj.model;
        session.summary = obj.title;
        session.createdAt = new Date(obj.started_at * 1000).toISOString();
        session.updatedAt = obj.ended_at ? new Date(obj.ended_at * 1000).toISOString() : session.createdAt;
        session.messageCount = obj.message_count || 0;
      }
      
      // 获取消息
      const messagesResult = db.exec(`
        SELECT id, session_id, role, content, timestamp
        FROM messages
        WHERE session_id = '${sessionId}'
        ORDER BY timestamp ASC
      `);
      
      if (messagesResult.length > 0) {
        const columns = messagesResult[0].columns;
        session.messages = messagesResult[0].values.map(row => {
          const obj = {};
          columns.forEach((col, i) => obj[col] = row[i]);
          return {
            id: obj.id,
            role: obj.role,
            content: obj.content,
            timestamp: new Date(obj.timestamp * 1000).toISOString(),
          };
        });
      }
      
      db.close();
      console.log('[IPC] Loaded', session.messages.length, 'messages for session', sessionId);
      
      return { success: true, session };
    } catch (error) {
      console.error('[IPC] get-session-detail error:', error.message);
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };