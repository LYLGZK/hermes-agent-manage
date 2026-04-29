// Skills IPC module — 技能列表

function register(ipcMain, deps) {
  const { path, fs, yaml } = deps;

  ipcMain.handle('install-skill', async (_, identifier, category, method) => {
    try {
      const { execFile } = require('child_process');
      let cmd, args;
      if (method === 'npx') {
        cmd = 'npx';
        args = ['skills', 'add', identifier];
      } else {
        cmd = 'hermes';
        args = ['skills', 'install', identifier];
        if (category) {
          args.push('--category', category);
        }
        args.push('--yes');
      }
      return new Promise((resolve) => {
        execFile(cmd, args, { timeout: 120000 }, (error, stdout, stderr) => {
          if (error) {
            resolve({ success: false, error: error.message || stderr || '安装技能失败' });
          } else {
            resolve({ success: true, output: stdout });
          }
        });
      });
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('list-skills', (_, hermesPath) => {
    try {
      const skillsPath = path.join(hermesPath, 'skills');
      if (!fs.existsSync(skillsPath)) {
        return { success: true, skills: [] };
      }

      const skills = [];

      // 递归查找 SKILL.md 文件
      const findSkills = (dir, category = '') => {
        const items = fs.readdirSync(dir, { withFileTypes: true });

        for (const item of items) {
          // 跳过隐藏目录
          if (item.name.startsWith('.')) continue;

          const itemPath = path.join(dir, item.name);

          if (item.isDirectory()) {
            // 检查是否是技能目录（包含 SKILL.md）
            const skillMdPath = path.join(itemPath, 'SKILL.md');
            if (fs.existsSync(skillMdPath)) {
              const content = fs.readFileSync(skillMdPath, 'utf-8');
              // 解析 YAML frontmatter
              const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
              let name = item.name;
              let description = '';
              let enabled = true;

              if (frontmatterMatch) {
                const frontmatter = frontmatterMatch[1];
                const nameMatch = frontmatter.match(/name:\s*(.+)/);
                const descMatch = frontmatter.match(/description:\s*(.+)/);
                if (nameMatch) name = nameMatch[1].trim();
                if (descMatch) description = descMatch[1].trim();
              }

              const stats = fs.statSync(skillMdPath);
              skills.push({
                id: category ? `${category}/${item.name}` : item.name,
                name: name,
                description: description,
                path: itemPath,
                enabled: enabled,
                createdAt: stats.birthtime.toISOString(),
                category: category || undefined,
              });
            } else {
              // 递归查找子目录
              findSkills(itemPath, category ? `${category}/${item.name}` : item.name);
            }
          }
        }
      };

      findSkills(skillsPath);

      return { success: true, skills };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 获取技能详情：SKILL.md 内容 + 目录下所有关联文件
  ipcMain.handle('get-skill-detail', (_, skillPath) => {
    try {
      if (!fs.existsSync(skillPath)) {
        return { success: false, error: '技能目录不存在' };
      }

      // 读取 SKILL.md
      const skillMdPath = path.join(skillPath, 'SKILL.md');
      let skillMdContent = '';
      let name = path.basename(skillPath);
      let description = '';
      let enabled = true;

      if (fs.existsSync(skillMdPath)) {
        skillMdContent = fs.readFileSync(skillMdPath, 'utf-8');
        const frontmatterMatch = skillMdContent.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
        if (frontmatterMatch) {
          const frontmatter = frontmatterMatch[1];
          const nameMatch = frontmatter.match(/name:\s*(.+)/);
          const descMatch = frontmatter.match(/description:\s*(.+)/);
          if (nameMatch) name = nameMatch[1].trim();
          if (descMatch) description = descMatch[1].trim();
        }
      }

      // 扫描目录下的关联文件
      const linkedFiles = [];
      const knownDirs = ['references', 'templates', 'scripts', 'assets'];

      const scanDir = (dirPath, fileType = 'other') => {
        if (!fs.existsSync(dirPath)) return;
        const items = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const item of items) {
          if (item.name.startsWith('.')) continue;
          const fullPath = path.join(dirPath, item.name);
          if (item.isDirectory()) {
            // 递归扫描子目录
            scanDir(fullPath, fileType);
          } else {
            const stats = fs.statSync(fullPath);
            linkedFiles.push({
              name: item.name,
              path: fullPath,
              type: fileType,
              size: stats.size,
              modifiedAt: stats.mtime.toISOString(),
            });
          }
        }
      };

      // 扫描已知子目录
      for (const knownDir of knownDirs) {
        scanDir(path.join(skillPath, knownDir), knownDir);
      }

      // 扫描根目录下的其他文件（排除 SKILL.md）
      const rootItems = fs.readdirSync(skillPath, { withFileTypes: true });
      for (const item of rootItems) {
        if (item.name.startsWith('.')) continue;
        if (item.name === 'SKILL.md') continue;
        if (knownDirs.includes(item.name)) continue;
        const fullPath = path.join(skillPath, item.name);
        if (item.isFile()) {
          const stats = fs.statSync(fullPath);
          linkedFiles.push({
            name: item.name,
            path: fullPath,
            type: 'other',
            size: stats.size,
            modifiedAt: stats.mtime.toISOString(),
          });
        }
      }

      // 从 SKILL.md 内容中解析引用的 MCP server 名称
      const mcpServerNames = new Set();
      if (skillMdContent) {
        // 模式1: mcp_{server_name}_{tool_name} 工具引用
        const toolRefMatches = skillMdContent.matchAll(/\bmcp_(\w+)_\w+/g);
        for (const match of toolRefMatches) {
          mcpServerNames.add(match[1]);
        }
        // 模式2: claude mcp add {server_name}
        const claudeAddMatches = skillMdContent.matchAll(/claude\s+mcp\s+add\s+(\S+)/g);
        for (const match of claudeAddMatches) {
          mcpServerNames.add(match[1].replace(/^["']|["']$/g, ''));
        }
        // 模式3: mcp_servers 配置引用中的 server name
        const configRefMatches = skillMdContent.matchAll(/mcp_servers:\s*\n((?:\s+\w+:.*\n)+)/g);
        for (const blockMatch of configRefMatches) {
          const serverLineMatches = blockMatch[1].matchAll(/^\s+(\w+):/gm);
          for (const sm of serverLineMatches) {
            mcpServerNames.add(sm[1]);
          }
        }
        // 模式4: "Exa MCP", "MCP server", "MCP 数据库" 等文本引用
        const textMentions = skillMdContent.matchAll(/(?:the\s+)?(\w+)\s+MCP(?:\s+server)?/gi);
        for (const match of textMentions) {
          const name = match[1];
          // 过滤掉常见非 server 名称的词
          if (!['a', 'an', 'the', 'this', 'any', 'no', 'each', 'my', 'your', 'using'].includes(name.toLowerCase())) {
            mcpServerNames.add(name);
          }
        }
      }

      // 从 skillPath 推算 category 和 id
      // skillPath 格式: /path/.hermes/skills/category/skill-name
      const parts = skillPath.split('/');
      const skillsIdx = parts.lastIndexOf('skills');
      let category = '';
      let id = '';
      if (skillsIdx >= 0 && parts.length > skillsIdx + 1) {
        const afterSkills = parts.slice(skillsIdx + 1);
        if (afterSkills.length > 1) {
          category = afterSkills.slice(0, -1).join('/');
          id = afterSkills.join('/');
        } else {
          id = afterSkills[0];
        }
      }

      const skillMdStats = fs.existsSync(skillMdPath) ? fs.statSync(skillMdPath) : null;

      return {
        success: true,
        detail: {
          id: id || name,
          name,
          description,
          path: skillPath,
          enabled,
          createdAt: skillMdStats ? skillMdStats.birthtime.toISOString() : new Date().toISOString(),
          category: category || undefined,
          skillMdContent,
          linkedFiles,
          mcpServers: Array.from(mcpServerNames),
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 读取技能关联文件内容
  ipcMain.handle('read-skill-file', (_, filePath) => {
    try {
      if (!fs.existsSync(filePath)) {
        return { success: false, error: '文件不存在' };
      }
      const content = fs.readFileSync(filePath, 'utf-8');
      return { success: true, content };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 写入技能文件（SKILL.md 或关联文件）
  ipcMain.handle('write-skill-file', (_, filePath, content) => {
    try {
      fs.writeFileSync(filePath, content, 'utf-8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 获取 MCP Server 列表 — 读取 config.yaml 的 mcp_servers 配置 + 从 tools 中按 server 分组获取工具
  ipcMain.handle('list-mcp-servers', (_, hermesPath) => {
    try {
      const { detectHermesPath } = deps;
      const configPath = path.join(hermesPath || detectHermesPath(), 'config.yaml');
      if (!fs.existsSync(configPath)) {
        return { success: true, servers: [] };
      }

      const configContent = fs.readFileSync(configPath, 'utf-8');

      // 使用 yaml 库解析 config.yaml，正确识别 transport 类型
      const config = yaml.load(configContent);
      const mcpServersConfig = config?.mcp_servers || {};
      const servers = [];

      for (const [serverName, serverConf] of Object.entries(mcpServersConfig)) {
        if (!serverConf || typeof serverConf !== 'object') continue;
        const hasUrl = !!serverConf.url;
        const transport = hasUrl ? 'http' : 'stdio';
        servers.push({
          name: serverName,
          transport,
          command: serverConf.command || undefined,
          args: serverConf.args || undefined,
          url: serverConf.url || undefined,
          enabled: true,
          tools: [],
        });
      }

      // 从 tools 列表中获取 MCP 工具，按 server 分组
      // MCP 工具命名规则: mcp_{server_name}_{tool_name}
      // 需要调用 list-tools IPC 获取工具列表，但这里直接用 getTools 函数
      // 为了避免循环依赖，我们直接扫描 tools
      const mcpTools = [];
      // 尝试从 hermes-agent 的 registry 获取 MCP 工具
      const hermesAgentPath = hermesPath || detectHermesPath();
      const toolsDir = path.join(hermesAgentPath, 'hermes-agent', 'tools');
      if (fs.existsSync(toolsDir)) {
        // 使用 Python 脚本获取所有工具（包括 MCP 工具）
        const venvPython = path.join(hermesAgentPath, 'hermes-agent', 'venv', 'bin', 'python3');
        const systemPython = 'python3';
        const pythonPath = fs.existsSync(venvPython) ? venvPython : systemPython;

        const pythonScript = `
import sys, json, os
sys.path.insert(0, r"${hermesAgentPath}/hermes-agent")
os.environ.setdefault("HERMES_HOME", r"${hermesAgentPath}")

from tools.registry import registry
try:
    from tools.registry import discover_builtin_tools
    discover_builtin_tools()
except Exception as e:
    print(f"WARN: discover_builtin_tools failed: {e}", file=sys.stderr)

# 尝试发现 MCP 工具
try:
    from tools.mcp_discovery import discover_mcp_tools
    discover_mcp_tools()
except Exception as e:
    print(f"WARN: discover_mcp_tools failed: {e}", file=sys.stderr)

results = []
for name in registry.get_all_tool_names():
    if name.startswith("mcp_"):
        entry = registry.get_entry(name)
        if not entry:
            continue
        schema = registry.get_schema(name)
        if not schema or not isinstance(schema, dict):
            continue
        tool_info = {
            "name": schema.get("name", name),
            "description": schema.get("description", ""),
            "source": "mcp",
            "enabled": True,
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
        results.append(tool_info)

print(json.dumps(results, ensure_ascii=False))
`;

        try {
          const result = require('child_process').spawnSync(
            pythonPath,
            ['-c', pythonScript],
            { timeout: 15000, maxBuffer: 5 * 1024 * 1024, encoding: 'utf-8' }
          );

          if (result.status === 0 && result.stdout) {
            const stdout = result.stdout.trim();
            if (stdout.startsWith('[')) {
              const parsed = JSON.parse(stdout);
              for (const toolDef of parsed) {
                if (!toolDef.name || !toolDef.name.startsWith('mcp_')) continue;
                mcpTools.push(toolDef);
              }
            }
          }
        } catch (e) {
          console.error('[MCP] Python script error:', e.message);
        }
      }

      // 将 MCP 工具按 server 分组，填充到 servers 中
      // 工具命名: mcp_{server}_{tool}，其中 server 中的 - 和 . 替换为 _
      for (const tool of mcpTools) {
        const fullName = tool.name;
        // 从 mcp_{server}_{tool} 中提取 server 和 tool
        // server 可能包含下划线（原名的 - 和 . 被替换），所以需要匹配已知 server
        let matchedServer = null;
        for (const server of servers) {
          const serverPrefix = `mcp_${server.name.replace(/[-.]/g, '_')}_`;
          if (fullName.startsWith(serverPrefix)) {
            matchedServer = server;
            break;
          }
        }

        if (matchedServer) {
          const serverPrefix = `mcp_${matchedServer.name.replace(/[-.]/g, '_')}_`;
          const toolName = fullName.slice(serverPrefix.length);
          matchedServer.tools.push({
            name: fullName,
            description: tool.description || '',
            serverName: matchedServer.name,
            toolName: toolName,
            enabled: tool.enabled ?? true,
            parameters: tool.parameters || [],
          });
        } else {
          // 工具对应的 server 不在 config.yaml 中，可能是动态发现的
          // 从工具名推断 server: mcp_{server}_{tool}
          const parts = fullName.replace(/^mcp_/, '').split('_');
          // 尝试找到 server 部分（取第一个部分作为 server 名）
          if (parts.length >= 2) {
            const inferredServerName = parts[0];
            // 检查是否已有这个推断的 server
            let existingServer = servers.find(s => s.name === inferredServerName);
            if (!existingServer) {
              existingServer = {
                name: inferredServerName,
                transport: 'stdio',
                enabled: true,
                tools: [],
              };
              servers.push(existingServer);
            }
            const serverPrefix = `mcp_${inferredServerName}_`;
            const toolName = fullName.slice(serverPrefix.length);
            existingServer.tools.push({
              name: fullName,
              description: tool.description || '',
              serverName: inferredServerName,
              toolName: toolName,
              enabled: tool.enabled ?? true,
              parameters: tool.parameters || [],
            });
          }
        }
      }

      return { success: true, servers };
    } catch (error) {
      console.error('[IPC] list-mcp-servers error:', error.message);
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
