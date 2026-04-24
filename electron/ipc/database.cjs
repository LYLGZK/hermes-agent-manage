// Database IPC module — SQLite database initialization and operation logs

let db = null;
let SQL = null;

function getDb() { return db; }
function getSQL() { return SQL; }

async function initDatabase(deps) {
  const { path, fs, app } = deps;

  try {
    // 尝试加载 better-sqlite3
    const Database = require('better-sqlite3');
    const dbPath = path.join(app.getPath('userData'), 'hermes-manager.db');
    
    db = new Database(dbPath);
    console.log('SQLite database initialized at:', dbPath);
    
    // 创建操作日志表
    db.exec(`
      CREATE TABLE IF NOT EXISTS operation_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT NOT NULL,
        user TEXT NOT NULL DEFAULT 'web_user',
        action_type TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT,
        target_name TEXT,
        before_value TEXT,
        after_value TEXT,
        details TEXT,
        status TEXT DEFAULT 'success',
        rollback_available INTEGER DEFAULT 1
      )
    `);
    
    // 创建索引
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_timestamp ON operation_logs(timestamp);
      CREATE INDEX IF NOT EXISTS idx_action_type ON operation_logs(action_type);
      CREATE INDEX IF NOT EXISTS idx_target_type ON operation_logs(target_type);
    `);
    
    console.log('Database tables created successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize better-sqlite3, trying sql.js:', error.message);
    
    try {
      // 回退到 sql.js (WebAssembly 版本)
      const initSqlJs = require('sql.js');
      SQL = await initSqlJs();
      const dbPath = path.join(app.getPath('userData'), 'hermes-manager.db');
      
      // 尝试加载现有数据库
      let dbBuffer = null;
      if (fs.existsSync(dbPath)) {
        dbBuffer = fs.readFileSync(dbPath);
      }
      
      db = dbBuffer 
        ? new SQL.Database(dbBuffer)
        : new SQL.Database();
      
      // 创建操作日志表
      db.run(`
        CREATE TABLE IF NOT EXISTS operation_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          timestamp TEXT NOT NULL,
          user TEXT NOT NULL DEFAULT 'web_user',
          action_type TEXT NOT NULL,
          target_type TEXT NOT NULL,
          target_id TEXT,
          target_name TEXT,
          before_value TEXT,
          after_value TEXT,
          details TEXT,
          status TEXT DEFAULT 'success',
          rollback_available INTEGER DEFAULT 1
        )
      `);
      
      // 创建索引
      db.run(`CREATE INDEX IF NOT EXISTS idx_timestamp ON operation_logs(timestamp)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_action_type ON operation_logs(action_type)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_target_type ON operation_logs(target_type)`);
      
      // 保存数据库
      saveDatabase(deps);
      
      console.log('SQL.js database initialized successfully');
      return true;
    } catch (sqlJsError) {
      console.error('Failed to initialize sql.js:', sqlJsError.message);
      return false;
    }
  }
}

function saveDatabase(deps) {
  const { path, fs, app } = deps;
  if (db && SQL) {
    try {
      const data = db.export();
      const buffer = Buffer.from(data);
      const dbPath = path.join(app.getPath('userData'), 'hermes-manager.db');
      fs.writeFileSync(dbPath, buffer);
    } catch (error) {
      console.error('Failed to save database:', error.message);
    }
  }
}

// 添加操作日志
function addOperationLog(log) {
  if (!db) return null;
  
  try {
    const timestamp = new Date().toISOString();
    
    if (db.prepare) {
      // better-sqlite3
      const stmt = db.prepare(`
        INSERT INTO operation_logs 
        (timestamp, user, action_type, target_type, target_id, target_name, before_value, after_value, details, status, rollback_available)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      stmt.run([
        timestamp,
        log.user || 'web_user',
        log.actionType,
        log.targetType,
        log.targetId || null,
        log.targetName || null,
        log.beforeValue ? JSON.stringify(log.beforeValue) : null,
        log.afterValue ? JSON.stringify(log.afterValue) : null,
        log.details || null,
        log.status || 'success',
        log.rollbackAvailable !== false ? 1 : 0
      ]);
      stmt.free();
      
      // 获取自增 id
      const lastId = db.prepare('SELECT last_insert_rowid() as id').get().id;
      return { id: lastId, timestamp, ...log };
    } else {
      // sql.js
      db.run(`
        INSERT INTO operation_logs 
        (timestamp, user, action_type, target_type, target_id, target_name, before_value, after_value, details, status, rollback_available)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        timestamp,
        log.user || 'web_user',
        log.actionType,
        log.targetType,
        log.targetId || null,
        log.targetName || null,
        log.beforeValue ? JSON.stringify(log.beforeValue) : null,
        log.afterValue ? JSON.stringify(log.afterValue) : null,
        log.details || null,
        log.status || 'success',
        log.rollbackAvailable !== false ? 1 : 0
      ]);
      
      saveDatabase({ path: require('path'), fs: require('fs'), app: require('electron').app });
      
      // 获取自增 id (sql.js)
      const result = db.exec('SELECT last_insert_rowid() as id');
      const lastId = result.length > 0 ? result[0].values[0][0] : null;
      return { id: lastId, timestamp, ...log };
    }
  } catch (error) {
    console.error('Failed to add operation log:', error.message);
    return null;
  }
}

// 获取操作日志
function getOperationLogs(filters = {}) {
  if (!db) return [];
  
  try {
    let query = 'SELECT * FROM operation_logs WHERE 1=1';
    const params = [];
    
    if (filters.actionType) {
      query += ' AND action_type = ?';
      params.push(filters.actionType);
    }
    
    if (filters.targetType) {
      query += ' AND target_type = ?';
      params.push(filters.targetType);
    }
    
    if (filters.startDate) {
      query += ' AND timestamp >= ?';
      params.push(filters.startDate);
    }
    
    if (filters.endDate) {
      query += ' AND timestamp <= ?';
      params.push(filters.endDate);
    }
    
    query += ' ORDER BY timestamp DESC';
    
    if (filters.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
    }
    
    if (db.prepare) {
      // better-sqlite3
      const stmt = db.prepare(query);
      if (params.length > 0) stmt.bind(params);
      
      const results = [];
      while (stmt.step()) {
        const row = stmt.getAsObject();
        results.push({
          ...row,
          beforeValue: row.before_value ? JSON.parse(row.before_value) : null,
          afterValue: row.after_value ? JSON.parse(row.after_value) : null,
        });
      }
      stmt.free();
      return results;
    } else {
      // sql.js
      const results = db.exec(query, params);
      if (results.length === 0) return [];
      
      const columns = results[0].columns;
      return results[0].values.map(row => {
        const obj = {};
        columns.forEach((col, i) => obj[col] = row[i]);
        return {
          ...obj,
          beforeValue: obj.before_value ? JSON.parse(obj.before_value) : null,
          afterValue: obj.after_value ? JSON.parse(obj.after_value) : null,
        };
      });
    }
  } catch (error) {
    console.error('Failed to get operation logs:', error.message);
    return [];
  }
}

// 删除操作日志
function deleteOperationLog(id) {
  if (!db) return false;
  
  try {
    if (db.prepare) {
      db.prepare('DELETE FROM operation_logs WHERE id = ?').run(id);
    } else {
      db.run('DELETE FROM operation_logs WHERE id = ?', [id]);
      saveDatabase({ path: require('path'), fs: require('fs'), app: require('electron').app });
    }
    return true;
  } catch (error) {
    console.error('Failed to delete operation log:', error.message);
    return false;
  }
}

// 清理旧日志
function clearOldLogs(daysToKeep = 30) {
  if (!db) return false;
  
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
    const cutoffStr = cutoffDate.toISOString();
    
    if (db.prepare) {
      db.prepare('DELETE FROM operation_logs WHERE timestamp < ? AND rollback_available = 0').run(cutoffStr);
    } else {
      db.run('DELETE FROM operation_logs WHERE timestamp < ? AND rollback_available = 0', [cutoffStr]);
      saveDatabase({ path: require('path'), fs: require('fs'), app: require('electron').app });
    }
    return true;
  } catch (error) {
    console.error('Failed to clear old logs:', error.message);
    return false;
  }
}

function register(ipcMain, deps) {
  ipcMain.handle('add-operation-log', (_, log) => {
    return addOperationLog(log);
  });

  ipcMain.handle('get-operation-logs', (_, filters) => {
    return getOperationLogs(filters);
  });

  ipcMain.handle('delete-operation-log', (_, id) => {
    return deleteOperationLog(id);
  });

  ipcMain.handle('clear-old-logs', (_, days) => {
    return clearOldLogs(days);
  });
}

module.exports = { register, initDatabase, getDb, getSQL, addOperationLog, getOperationLogs, deleteOperationLog, clearOldLogs };
