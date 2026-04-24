// Tools IPC module — 工具管理
// 扫描插件目录中的 schemas.py，读取工具名称、描述、参数等信息
// 同时扫描 hermes-agent/tools/*.py 提取内置核心工具

function register(ipcMain, deps) {
  const { path, fs, os, detectHermesPath, addOperationLog, parseSimpleYaml } = deps;

  // 解析 schemas.py 文件，提取工具定义
  // schemas.py 格式: TOOL_NAME = { "name": "...", "description": "...", "parameters": { ... } }
  function parseSchemasPy(content) {
    const tools = [];
    // 匹配 Python 变量赋值: VAR_NAME = { ... }
    const varPattern = /^(\w+)\s*=\s*\{/gm;
    let match;

    while ((match = varPattern.exec(content)) !== null) {
      const varName = match[1];
      const startIdx = match.index + match[0].length - 1; // 指向 { 的位置

      // 从 { 开始，找到匹配的 } (支持嵌套)
      let depth = 0;
      let endIdx = startIdx;
      for (let i = startIdx; i < content.length; i++) {
        if (content[i] === '{') depth++;
        if (content[i] === '}') {
          depth--;
          if (depth === 0) {
            endIdx = i;
            break;
          }
        }
      }

      const dictStr = content.slice(startIdx, endIdx + 1);

      // 将 Python dict 字符串转为可解析的 JSON
      // 步骤: 1) 保护双引号字符串内容  2) 处理字符串拼接  3) 替换单引号定界符  4) 还原  5) 其他清理
      const ESC_QUOTE = '\x00ESCQUOTE\x00';
      const ESC_SQUOTE = '\x00ESCSQUOTE\x00';
      let jsonStr = dictStr
        // 保护已转义的双引号
        .replace(/\\\"/g, ESC_QUOTE)
        // 保护双引号字符串内的内容（含单引号）: "xxx'yyy" → "xxxESCSQUOTEyyy"
        .replace(/"([^"]*)"/g, (_, inner) => '"' + inner.replace(/'/g, ESC_SQUOTE) + '"')
        // 处理多行括号字符串拼接: (⏎"abc"⏎"def"⏎) → "abcdef"
        .replace(/\(\s*((?:"[^"]*"\s*)+)\)/g, (_, inner) => {
          const parts = inner.match(/"[^"]*"/g) || []
          const combined = parts.map(s => s.slice(1, -1)).join('')
          return '"' + combined.replace(/"/g, ESC_QUOTE) + '"'
        })
        // 处理多行字符串拼接 (无括号): "abc"\n"def" → "abcdef"
        .replace(/(?:"[^"]*")\s*\n\s*(?:"[^"]*")/g, (match) => {
          const parts = match.match(/"[^"]*"/g) || []
          const combined = parts.map(s => s.slice(1, -1)).join('')
          return '"' + combined.replace(/"/g, ESC_QUOTE) + '"'
        })
        // 替换单引号定界符为双引号（此时字符串内的单引号已被保护）
        .replace(/'/g, '"')
        // 还原保护的单引号（字符串内容中的单引号保持原样）
        .replace(new RegExp(ESC_SQUOTE, 'g'), "'")
        // 还原转义双引号
        .replace(new RegExp(ESC_QUOTE, 'g'), '\\"')
        // 处理 Python trailing comma (dict/list 中最后一个元素后的逗号)
        .replace(/,\s*([}\]])/g, '$1')
        // 处理 Python True/False/None
        .replace(/True/g, 'true')
        .replace(/False/g, 'false')
        .replace(/None/g, 'null');

      try {
        const toolDef = JSON.parse(jsonStr);
        if (toolDef.name && toolDef.description) {
          // 提取参数信息
          const parameters = [];
          if (toolDef.parameters && toolDef.parameters.properties) {
            const required = toolDef.parameters.required || [];
            for (const [paramName, paramDef] of Object.entries(toolDef.parameters.properties)) {
              parameters.push({
                name: paramName,
                type: paramDef.type || 'string',
                description: paramDef.description || '',
                required: required.includes(paramName),
                default: paramDef.default || undefined,
              });
            }
          }

          tools.push({
            name: toolDef.name,
            description: toolDef.description,
            parameters,
            parameterSchema: toolDef.parameters || null,
          });
        }
      } catch (e) {
        // 解析失败，跳过此工具定义
        console.error(`[Tools] Failed to parse ${varName}:`, e.message);
      }
    }

    return tools;
  }

  // 通过调用 Python 脚本提取 hermes-agent 内置工具的 schema
  // 比 JS 中逐个 hack Python 语法更可靠，能正确处理:
  //   - 括号字符串拼接 ("a" "b")
  //   - 三引号字符串 """..."""
  //   - f-string f"...{expr}..."
  //   - 变量引用 (MAX_CHOICES, TERMINAL_TOOL_DESCRIPTION)
  //   - dict comprehension {s["name"]: s for s in ...}
  function getBuiltinToolsViaPython(hermesPath) {
    const toolsDir = path.join(hermesPath, 'hermes-agent', 'tools');
    if (!fs.existsSync(toolsDir)) return [];

    // 内联 Python 脚本: 导入 tool modules, 从 registry 提取所有已注册工具的 schema
    const pythonScript = `
import sys, json
sys.path.insert(0, r"${hermesPath}/hermes-agent")

# 设置必要的环境变量以避免 import 报错
import os
os.environ.setdefault("HERMES_HOME", r"${hermesPath}")

# 导入 registry 并触发内置工具注册
from tools.registry import registry
try:
    from tools.registry import discover_builtin_tools
    discover_builtin_tools()
except Exception as e:
    print(f"WARN: discover_builtin_tools failed: {e}", file=sys.stderr)

# 使用 registry 公开 API 提取所有工具的 schema
results = []
for name in registry.get_all_tool_names():
    entry = registry.get_entry(name)
    if not entry:
        continue
    schema = registry.get_schema(name)
    if not schema or not isinstance(schema, dict):
        continue
    tool_info = {
        "name": schema.get("name", name),
        "description": schema.get("description", ""),
        "toolset": entry.toolset or "",
        "emoji": entry.emoji or "",
    }
    params = schema.get("parameters", {})
    if params and params.get("properties"):
        parameters = []
        required = params.get("required", [])
        for pname, pdef in params.get("properties", {}).items():
            parameters.append({
                "name": pname,
                "type": pdef.get("type", "string"),
                "description": pdef.get("description", ""),
                "required": pname in required,
                "default": pdef.get("default"),
            })
        tool_info["parameters"] = parameters
        tool_info["parameterSchema"] = params
    else:
        tool_info["parameters"] = []
        tool_info["parameterSchema"] = None
    results.append(tool_info)

print(json.dumps(results, ensure_ascii=False))
`;

    try {
      // 优先使用 hermes-agent 的 venv Python
      const venvPython = path.join(hermesPath, 'hermes-agent', 'venv', 'bin', 'python3');
      const systemPython = 'python3';
      const pythonPath = fs.existsSync(venvPython) ? venvPython : systemPython;

      const result = require('child_process').spawnSync(
        pythonPath,
        ['-c', pythonScript],
        { timeout: 15000, maxBuffer: 5 * 1024 * 1024, encoding: 'utf-8' }
      );

      if (result.error) {
        console.error('[Tools] Python spawn error:', result.error.message);
        return [];
      }

      if (result.status !== 0) {
        console.error('[Tools] Python script error:', (result.stderr || '').substring(0, 500));
        return [];
      }

      const stdout = (result.stdout || '').trim();
      if (!stdout || !stdout.startsWith('[')) return [];

      const parsed = JSON.parse(stdout);
      const tools = [];

      for (const toolDef of parsed) {
        if (!toolDef.name || !toolDef.description) continue;
        tools.push({
          name: toolDef.name,
          description: toolDef.description,
          version: '',
          source: 'builtin',
          enabled: true,
          path: path.join(toolsDir, '*.py'),
          pluginName: toolDef.toolset,
          category: toolDef.toolset,
          parameters: toolDef.parameters || [],
          parameterSchema: toolDef.parameterSchema || null,
          emoji: toolDef.emoji || '',
          error: null,
          createdAt: '',
          updatedAt: '',
        });
      }

      return tools;
    } catch (e) {
      console.error('[Tools] getBuiltinToolsViaPython error:', e.message);
      return [];
    }
  }

  // 获取工具列表 — 扫描所有插件目录中的 schemas.py + 内置工具
  function getTools() {
    const tools = [];

    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return tools;

      // 读取 config.yaml 中 disabled 插件列表
      let disabledPlugins = new Set();
      try {
        const configPath = path.join(hermesPath, 'config.yaml');
        if (fs.existsSync(configPath)) {
          const configContent = fs.readFileSync(configPath, 'utf-8');
          const disabledMatch = configContent.match(/disabled:\s*\[([^\]]*)\]/);
          if (disabledMatch && disabledMatch[1]) {
            disabledMatch[1].split(',').forEach(item => {
              const name = item.trim().replace(/^['"]|['"]$/g, '');
              if (name) disabledPlugins.add(name);
            });
          }
        }
      } catch (e) { /* ignore */ }

      // 读取 config.yaml 中 toolsets 配置
      let enabledToolsets = new Set();
      let disabledToolsets = new Set();
      try {
        const configPath = path.join(hermesPath, 'config.yaml');
        if (fs.existsSync(configPath)) {
          const configContent = fs.readFileSync(configPath, 'utf-8');
          // 解析 toolsets 字段
          const toolsetsMatch = configContent.match(/toolsets:\s*\[([^\]]*)\]/);
          if (toolsetsMatch && toolsetsMatch[1]) {
            toolsetsMatch[1].split(',').forEach(item => {
              const name = item.trim().replace(/^['"]|['"]$/g, '');
              if (name) enabledToolsets.add(name);
            });
          }
        }
      } catch (e) { /* ignore */ }

      // 扫描插件目录
      const pluginDirs = [
        path.join(hermesPath, 'plugins'),
        path.join(hermesPath, 'hermes-agent', 'plugins'),
      ];

      function scanPluginDir(dir, depth) {
        if (depth > 2) return;
        if (!fs.existsSync(dir)) return;

        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
          const fullPath = path.join(dir, entry.name);
          if (!entry.isDirectory()) continue;

          const yamlPath = path.join(fullPath, 'plugin.yaml');
          const ymlPath = path.join(fullPath, 'plugin.yml');

          if (fs.existsSync(yamlPath) || fs.existsSync(ymlPath)) {
            // 这是一个插件目录
            try {
              const yamlContent = fs.readFileSync(fs.existsSync(yamlPath) ? yamlPath : ymlPath, 'utf-8');
              const pluginData = parseSimpleYaml(yamlContent);
              const pluginName = pluginData.name || entry.name;
              const isPluginDisabled = disabledPlugins.has(pluginName);

              // 读取 schemas.py
              const schemasPath = path.join(fullPath, 'schemas.py');
              if (fs.existsSync(schemasPath)) {
                const schemasContent = fs.readFileSync(schemasPath, 'utf-8');
                const parsedTools = parseSchemasPy(schemasContent);

                for (const toolDef of parsedTools) {
                  // 工具启用状态: 插件启用 + 工具在 toolsets 中(如果 toolsets 有配置)
                  const isToolEnabled = !isPluginDisabled;
                  const stats = fs.statSync(schemasPath);

                  tools.push({
                    name: toolDef.name,
                    description: toolDef.description,
                    version: pluginData.version || '',
                    source: 'plugin',
                    enabled: isToolEnabled,
                    path: schemasPath,
                    pluginName: pluginName,
                    category: pluginData.category || '',
                    parameters: toolDef.parameters,
                    error: isPluginDisabled ? '所属插件已禁用' : null,
                    createdAt: stats.birthtime ? stats.birthtime.toISOString() : '',
                    updatedAt: stats.mtime.toISOString(),
                  });
                }
              }
            } catch (e) {
              console.error(`[Tools] Error scanning plugin ${entry.name}:`, e.message);
            }
          } else {
            // 嵌套目录，继续扫描
            scanPluginDir(fullPath, depth + 1);
          }
        }
      }

      for (const pluginDir of pluginDirs) {
        scanPluginDir(pluginDir, 0);
      }

      // 也扫描 skills 目录中的工具 (skill 可能也提供工具)
      const skillsDir = path.join(hermesPath, 'skills');
      if (fs.existsSync(skillsDir)) {
        // skills 目录下的工具暂不扫描，后续可扩展
      }

      // 扫描内置工具 (hermes-agent/tools/*.py)
      const builtinTools = getBuiltinToolsViaPython(hermesPath);

      // 合并：插件工具 + 内置工具，按 name 去重（插件优先）
      const seenNames = new Set(tools.map(t => t.name));
      for (const bt of builtinTools) {
        if (!seenNames.has(bt.name)) {
          tools.push(bt);
          seenNames.add(bt.name);
        }
      }

    } catch (error) {
      console.error('[Tools] Error:', error.message);
    }

    return tools;
  }

  // IPC Handlers

  // 获取工具列表
  ipcMain.handle('list-tools', () => {
    try {
      const tools = getTools();
      return { success: true, tools };
    } catch (error) {
      console.error('[IPC] list-tools error:', error.message);
      return { success: false, error: error.message };
    }
  });

  // 启用工具 (通过启用所属插件)
  ipcMain.handle('enable-tool', (_, toolName, pluginName) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      // 启用工具 = 启用所属插件
      const configPath = path.join(hermesPath, 'config.yaml');
      if (!fs.existsSync(configPath)) return { success: false, error: 'config.yaml not found' };

      let content = fs.readFileSync(configPath, 'utf-8');
      const disabledMatch = content.match(/disabled:\s*\[([^\]]*)\]/);
      if (disabledMatch) {
        const items = disabledMatch[1]
          .split(',')
          .map(i => i.trim().replace(/^['"]|['"]$/g, ''))
          .filter(i => i && i !== pluginName);
        const newList = items.map(i => `'${i}'`).join(', ');
        content = content.replace(/disabled:\s*\[[^\]]*\]/, `disabled: [${newList}]`);
        fs.writeFileSync(configPath, content, 'utf-8');
      }

      addOperationLog({
        actionType: 'update', targetType: 'other', targetId: toolName,
        targetName: toolName, details: `启用工具 ${toolName} (插件 ${pluginName})`,
        status: 'success',
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 禁用工具 (通过禁用所属插件)
  ipcMain.handle('disable-tool', (_, toolName, pluginName) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const configPath = path.join(hermesPath, 'config.yaml');
      let content = '';
      if (fs.existsSync(configPath)) {
        content = fs.readFileSync(configPath, 'utf-8');
      }

      const disabledMatch = content.match(/disabled:\s*\[([^\]]*)\]/);
      if (disabledMatch) {
        const items = disabledMatch[1]
          .split(',')
          .map(i => i.trim().replace(/^['"]|['"]$/g, ''))
          .filter(i => i);
        if (!items.includes(pluginName)) { items.push(pluginName); }
        const newList = items.map(i => `'${i}'`).join(', ');
        content = content.replace(/disabled:\s*\[[^\]]*\]/, `disabled: [${newList}]`);
      } else {
        if (content.includes('plugins:')) {
          content = content.replace(/plugins:/, `plugins:\n  disabled: ['${pluginName}']`);
        } else {
          content += `\nplugins:\n  disabled: ['${pluginName}']\n`;
        }
      }

      fs.writeFileSync(configPath, content, 'utf-8');

      addOperationLog({
        actionType: 'update', targetType: 'other', targetId: toolName,
        targetName: toolName, details: `禁用工具 ${toolName} (插件 ${pluginName})`,
        status: 'success',
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 导入/安装工具 (通过安装插件)
  ipcMain.handle('import-tool', async (_, identifier) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      // 安装工具 = 安装包含该工具的插件
      let cmd;
      if (identifier.startsWith('git+') || identifier.startsWith('http')) {
        cmd = `pip install "${identifier}"`;
      } else if (identifier.startsWith('/') || identifier.startsWith('./') || identifier.startsWith('~')) {
        const pluginsDir = path.join(hermesPath, 'plugins');
        if (!fs.existsSync(pluginsDir)) fs.mkdirSync(pluginsDir, { recursive: true });
        const srcPath = identifier.replace(/^~/, os.homedir());
        const pluginName = path.basename(srcPath);
        const destPath = path.join(pluginsDir, pluginName);
        if (fs.existsSync(destPath)) {
          return { success: false, error: `插件目录已存在: ${pluginName}` };
        }
        fs.cpSync(srcPath, destPath, { recursive: true });

        addOperationLog({
          actionType: 'create', targetType: 'other', targetId: pluginName,
          targetName: pluginName, details: `从本地导入工具插件: ${identifier}`,
          status: 'success',
        });

        return { success: true, message: `工具插件 "${pluginName}" 已从本地导入` };
      } else {
        cmd = `pip install "${identifier}"`;
      }

      const result = await new Promise((resolve) => {
        const proc = require('child_process').spawn('sh', ['-c', cmd], { timeout: 120000 });
        let stdout = '', stderr = '';
        proc.stdout.on('data', (d) => { stdout += d.toString(); });
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => { resolve({ code, stdout, stderr }); });
        proc.on('error', (err) => { resolve({ code: 1, stdout: '', stderr: err.message }); });
      });

      if (result.code === 0) {
        addOperationLog({
          actionType: 'create', targetType: 'other', targetId: identifier,
          targetName: identifier, details: `安装工具插件: ${identifier}`,
          status: 'success',
        });
        return { success: true, message: '工具插件安装成功' };
      } else {
        return { success: false, error: result.stderr || '安装失败' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 更新工具 (通过更新所属插件)
  ipcMain.handle('update-tool', async (_, toolName, pluginName) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      const pipName = `hermes-plugin-${pluginName}`;
      const cmd = `pip install --upgrade "${pipName}" 2>/dev/null || pip install --upgrade "${pluginName}"`;

      const result = await new Promise((resolve) => {
        const proc = require('child_process').spawn('sh', ['-c', cmd], { timeout: 120000 });
        let stdout = '', stderr = '';
        proc.stdout.on('data', (d) => { stdout += d.toString(); });
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => { resolve({ code, stdout, stderr }); });
        proc.on('error', (err) => { resolve({ code: 1, stdout: '', stderr: err.message }); });
      });

      if (result.code === 0) {
        return { success: true, message: `工具 "${toolName}" (插件 "${pluginName}") 更新成功` };
      } else {
        return { success: false, error: result.stderr || '更新失败，可能是本地插件不支持 pip 更新' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 删除工具 (通过删除所属插件)
  ipcMain.handle('remove-tool', async (_, toolName, pluginName) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) return { success: false, error: 'Hermes path not found' };

      // 先从 disabled 列表移除
      const configPath = path.join(hermesPath, 'config.yaml');
      if (fs.existsSync(configPath)) {
        let content = fs.readFileSync(configPath, 'utf-8');
        const disabledMatch = content.match(/disabled:\s*\[([^\]]*)\]/);
        if (disabledMatch) {
          const items = disabledMatch[1]
            .split(',')
            .map(i => i.trim().replace(/^['"]|['"]$/g, ''))
            .filter(i => i && i !== pluginName);
          const newList = items.map(i => `'${i}'`).join(', ');
          content = content.replace(/disabled:\s*\[[^\]]*\]/, `disabled: [${newList}]`);
          fs.writeFileSync(configPath, content, 'utf-8');
        }
      }

      // 删除插件目录
      const possiblePaths = [
        path.join(hermesPath, 'plugins', pluginName),
        path.join(hermesPath, 'hermes-agent', 'plugins', pluginName),
      ];

      for (const pluginDir of possiblePaths) {
        if (fs.existsSync(pluginDir)) {
          fs.rmSync(pluginDir, { recursive: true, force: true });

          addOperationLog({
            actionType: 'delete', targetType: 'other', targetId: toolName,
            targetName: toolName, details: `删除工具 ${toolName} (插件 ${pluginName})`,
            status: 'success',
          });

          return { success: true };
        }
      }

      // 嵌套目录递归查找
      function findPluginDir(dir) {
        if (!fs.existsSync(dir)) return null;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (!entry.isDirectory() || entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
          const fullPath = path.join(dir, entry.name);
          if (entry.name === pluginName && (fs.existsSync(path.join(fullPath, 'plugin.yaml')) || fs.existsSync(path.join(fullPath, 'plugin.yml')))) {
            return fullPath;
          }
          const found = findPluginDir(fullPath);
          if (found) return found;
        }
        return null;
      }

      const found = findPluginDir(path.join(hermesPath, 'plugins')) || findPluginDir(path.join(hermesPath, 'hermes-agent', 'plugins'));
      if (found) {
        fs.rmSync(found, { recursive: true, force: true });
        return { success: true };
      }

      return { success: false, error: `未找到插件目录: ${pluginName}` };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 读取工具文件内容 (schemas.py 或 tools.py)
  ipcMain.handle('read-tool-file', (_, filePath) => {
    try {
      if (!fs.existsSync(filePath)) return { success: false, error: '文件不存在' };
      const content = fs.readFileSync(filePath, 'utf-8');
      return { success: true, content };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 写入工具文件内容 (修改 schemas.py 或 tools.py)
  ipcMain.handle('write-tool-file', (_, filePath, content) => {
    try {
      if (!fs.existsSync(filePath)) return { success: false, error: '文件不存在' };
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, content, 'utf-8');

      addOperationLog({
        actionType: 'update', targetType: 'other', targetId: filePath,
        targetName: path.basename(filePath), details: `修改工具文件: ${filePath}`,
        status: 'success',
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };