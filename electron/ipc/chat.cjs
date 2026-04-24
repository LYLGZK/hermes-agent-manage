// Chat IPC module — 聊天功能（通过 Hermes Agent API Server 调用）

function register(ipcMain, deps) {
  const { path, fs, detectHermesPath, addOperationLog, getEnvFile } = deps;

  ipcMain.handle('send-chat-message', async (_, { message, model, sessionId }) => {
    const hermesPath = detectHermesPath();
    if (!hermesPath) {
      return { success: false, error: 'Hermes 路径未找到' };
    }

    // 生成或使用现有 sessionId
    const timestamp = new Date();
    const sessionIdToUse = sessionId || `${timestamp.getFullYear()}${String(timestamp.getMonth() + 1).padStart(2, '0')}${String(timestamp.getDate()).padStart(2, '0')}_${String(timestamp.getHours()).padStart(2, '0')}${String(timestamp.getMinutes()).padStart(2, '0')}${String(timestamp.getSeconds()).padStart(2, '0')}_${Math.random().toString(36).substring(2, 8)}`;

    // Session 文件路径
    const sessionsPath = path.join(hermesPath, 'sessions');
    const sessionFile = path.join(sessionsPath, `session_${sessionIdToUse}.json`);

    // 读取或创建 session 数据
    let sessionData = {
      session_id: sessionIdToUse, model: model || 'hermes-agent',
      platform: 'electron-gui', session_start: timestamp.toISOString(),
      last_updated: timestamp.toISOString(), messages: [],
    };

    if (fs.existsSync(sessionFile)) {
      try {
        const existingData = JSON.parse(fs.readFileSync(sessionFile, 'utf-8'));
        sessionData = { ...existingData, last_updated: timestamp.toISOString() };
      } catch (e) {
        console.error('[Chat] Failed to read existing session:', e.message);
      }
    }

    try {
      // 读取 .env 获取 API Server 配置
      const envVars = getEnvFile();
      const apiServerEnabled = envVars['API_SERVER_ENABLED'] === 'true';
      const apiServerPort = envVars['API_SERVER_PORT'] || '8642';
      const apiServerKey = envVars['API_SERVER_KEY'] || '';

      console.log('[Chat] API Server enabled:', apiServerEnabled);
      console.log('[Chat] API Server port:', apiServerPort);
      console.log('[Chat] API Server key configured:', apiServerKey ? 'YES' : 'NO');

      if (!apiServerEnabled) {
        return { success: false, error: 'Hermes API Server 未启用。请在 ~/.hermes/.env 中设置 API_SERVER_ENABLED=true，然后运行 hermes gateway' };
      }

      // 调用 Hermes Agent API Server
      const baseUrl = `http://127.0.0.1:${apiServerPort}`;
      const endpoint = '/v1/chat/completions';

      const headers = { 'Content-Type': 'application/json' };
      if (apiServerKey) { headers['Authorization'] = 'Bearer ' + apiServerKey; }

      // 构建请求
      const requestBody = {
        model: 'hermes-agent',
        messages: [{ role: 'user', content: message }],
        stream: false,
      };

      console.log('[Chat] Sending request to Hermes Agent:', baseUrl + endpoint);
      console.log('[Chat] Message:', message.substring(0, 100) + (message.length > 100 ? '...' : ''));

      const response = await fetch(baseUrl + endpoint, {
        method: 'POST', headers, body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[Chat] API error:', response.status, errorText);
        return { success: false, error: `API 错误: ${response.status} ${errorText.substring(0, 200)}` };
      }

      const result = await response.json();
      const responseText = result.choices?.[0]?.message?.content || result.response || '';

      if (!responseText) {
        return { success: false, error: 'Hermes Agent 未返回有效响应' };
      }

      // 1. 写入 session 文件
      sessionData.messages.push({ role: 'user', content: message, timestamp: timestamp.toISOString() });
      sessionData.messages.push({ role: 'assistant', content: responseText, timestamp: new Date().toISOString() });
      sessionData.last_updated = new Date().toISOString();

      if (!fs.existsSync(sessionsPath)) {
        fs.mkdirSync(sessionsPath, { recursive: true });
      }
      fs.writeFileSync(sessionFile, JSON.stringify(sessionData, null, 2), 'utf-8');
      console.log('[Chat] Session saved to:', sessionFile);

      // 2. 写入 Hermes state.db
      const stateDbPath = path.join(hermesPath, 'state.db');
      if (fs.existsSync(stateDbPath)) {
        try {
          const StateDatabase = require('better-sqlite3');
          const stateDb = new StateDatabase(stateDbPath);
          const nowTs = Date.now() / 1000;
          const sessionStartTs = timestamp.getTime() / 1000;

          const existingSession = stateDb.prepare(`SELECT id, message_count FROM sessions WHERE id = ?`).get(sessionIdToUse);
          const sessionExists = existingSession !== undefined;

          if (!sessionExists) {
            stateDb.prepare(`
              INSERT INTO sessions (id, source, model, started_at, title, message_count)
              VALUES (?, ?, ?, ?, ?, 0)
            `).run(sessionIdToUse, 'electron-gui', model || 'hermes-agent', sessionStartTs, message.substring(0, 50));
          }

          stateDb.prepare(`INSERT INTO messages (session_id, role, content, timestamp) VALUES (?, ?, ?, ?)`)
            .run(sessionIdToUse, 'user', message, sessionStartTs);
          stateDb.prepare(`INSERT INTO messages (session_id, role, content, timestamp) VALUES (?, ?, ?, ?)`)
            .run(sessionIdToUse, 'assistant', responseText, nowTs);

          const currentCount = sessionExists ? (existingSession.message_count || 0) : 0;
          const newMessageCount = currentCount + 2;
          stateDb.prepare(`UPDATE sessions SET message_count = ?, ended_at = ?, title = ? WHERE id = ?`)
            .run(newMessageCount, nowTs, message.substring(0, 50), sessionIdToUse);

          stateDb.close();
          console.log('[Chat] Session saved to state.db, message_count:', newMessageCount);
        } catch (dbError) {
          console.error('[Chat] Failed to save to state.db:', dbError.message);
        }
      }

      // 3. 记录操作日志
      addOperationLog({
        actionType: 'chat_request', targetType: 'session', targetId: sessionIdToUse,
        targetName: `session_${sessionIdToUse}`,
        details: `用户消息: ${message.substring(0, 50)}${message.length > 50 ? '...' : ''}`,
        status: 'success',
      });

      return { success: true, response: responseText, sessionId: sessionIdToUse };
    } catch (error) {
      console.error('[Chat] Error:', error.message);
      addOperationLog({
        actionType: 'chat_request', targetType: 'session', targetId: sessionIdToUse,
        details: `错误: ${error.message}`, status: 'failed',
      });
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
