// Skills IPC module — 技能列表

function register(ipcMain, deps) {
  const { path, fs } = deps;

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
}

module.exports = { register };
