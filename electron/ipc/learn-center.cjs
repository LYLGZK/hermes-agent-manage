// Learn Center IPC module — 学习中心：文档获取、翻译、剪贴板

function register(ipcMain, deps) {
  const { path, fs, detectHermesPath } = deps;

  // 学习中心：代理获取文档页面内容
  ipcMain.handle('fetch-doc-page', async (_, url) => {
    try {
      const { net } = require('electron');
      const response = await net.fetch(url);
      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }
      const html = await response.text();
      // vitepress 使用 class="vp-doc" 包裹内容
      const contentMatch = html.match(/<div[^>]*class="vp-doc"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/main>/);
      if (contentMatch) {
        let content = contentMatch[1]
          .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h[1-6]>/g, (_, level, text) => {
            const clean = text.replace(/<[^>]+>/g, '').trim();
            return '\n' + '#'.repeat(parseInt(level)) + ' ' + clean + '\n';
          })
          .replace(/<code[^>]*>([\s\S]*?)<\/code>/g, '`$1`')
          .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g, (_, text) => {
            return '\n```\n' + text.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"') + '\n```\n';
          })
          .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)')
          .replace(/<strong>([\s\S]*?)<\/strong>/g, '**$1**')
          .replace(/<em>([\s\S]*?)<\/em>/g, '*$1*')
          .replace(/<li[^>]*>([\s\S]*?)<\/li>/g, '- $1')
          .replace(/<br\s*\/?>/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        return { success: true, content };
      }
      return { success: true, content: html, isHtml: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 学习中心：段落级翻译（接收文本，调用模型 API 翻译）
  ipcMain.handle('translate-text', async (_, text) => {
    try {
      const hermesPath = detectHermesPath();
      if (!hermesPath) {
        return { success: false, error: '未找到 Hermes 安装路径' };
      }
      const configPath = path.join(hermesPath, 'config.yaml');
      if (!fs.existsSync(configPath)) {
        return { success: false, error: '未找到 config.yaml' };
      }
      const configContent = fs.readFileSync(configPath, 'utf-8');

      const apiKeyMatch = configContent.match(/api_key:\s*['"]?([^'"\n]+)['"]?/);
      const baseUrlMatch = configContent.match(/base_url:\s*['"]?([^'"\n]+)['"]?/);
      const modelMatch = configContent.match(/default:\s*['"]?([^'"\n]+)['"]?/);

      const apiKey = apiKeyMatch ? apiKeyMatch[1].trim() : '';
      const baseUrl = baseUrlMatch ? baseUrlMatch[1].trim() : 'https://open.bigmodel.cn/api/paas/v4';
      const model = modelMatch ? modelMatch[1].trim() : 'glm-5.1';

      if (!apiKey) {
        return { success: false, error: 'config.yaml 中未配置 api_key' };
      }

      const { net } = require('electron');
      const translatePrompt = '你是一个资深的旅美20年大模型开发工程师，现在你拿到了一段全英文的网站学习资料段落，需要将他专业的翻译成中文。翻译的内容要专业，不能胡编。请保持原文的 markdown 格式（标题、代码块、链接等），只翻译文字内容，代码和命令不翻译。直接输出翻译结果，不要加任何解释或前缀。';

      const apiResponse = await net.fetch(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: translatePrompt },
            { role: 'user', content: text },
          ],
          temperature: 0.3,
          max_tokens: 2048,
        }),
      });

      if (!apiResponse.ok) {
        const errText = await apiResponse.text();
        return { success: false, error: `翻译 API 调用失败: HTTP ${apiResponse.status} - ${errText.substring(0, 200)}` };
      }

      const apiResult = JSON.parse(await apiResponse.text());
      const translatedText = apiResult.choices?.[0]?.message?.content || '';

      if (!translatedText) {
        return { success: false, error: '翻译结果为空' };
      }

      return { success: true, translated: translatedText };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 剪贴板写入
  ipcMain.handle('write-clipboard', (_, text) => {
    try {
      const { clipboard } = require('electron');
      clipboard.writeText(text);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 学习中心：翻译文档页面内容（调用模型 API）
  ipcMain.handle('translate-doc-page', async (_, url) => {
    try {
      const { net } = require('electron');

      // 1. 获取文档页面 HTML
      const response = await net.fetch(url);
      if (!response.ok) {
        return { success: false, error: `获取页面失败: HTTP ${response.status}` };
      }
      const html = await response.text();

      // 2. 提取 vp-doc 内容并转为纯文本/markdown
      const contentMatch = html.match(/<div[^>]*class="vp-doc"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/main>/);
      let docContent = '';
      if (contentMatch) {
        docContent = contentMatch[1]
          .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h[1-6]>/g, (_, level, text) => {
            const clean = text.replace(/<[^>]+>/g, '').trim();
            return '\n' + '#'.repeat(parseInt(level)) + ' ' + clean + '\n';
          })
          .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g, (_, text) => {
            return '\n```\n' + text.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"') + '\n```\n';
          })
          .replace(/<code[^>]*>([\s\S]*?)<\/code>/g, '`$1`')
          .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)')
          .replace(/<strong>([\s\S]*?)<\/strong>/g, '**$1**')
          .replace(/<em>([\s\S]*?)<\/em>/g, '*$1*')
          .replace(/<li[^>]*>([\s\S]*?)<\/li>/g, '- $1')
          .replace(/<br\s*\/?>/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      } else {
        // fallback: 直接提取 body 文本
        const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/);
        docContent = bodyMatch ? bodyMatch[1].replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim() : '';
      }

      if (!docContent || docContent.length < 10) {
        return { success: false, error: '文档内容为空或过短' };
      }

      // 3. 从 hermes config.yaml 读取 API 配置
      const hermesPath = detectHermesPath();
      if (!hermesPath) {
        return { success: false, error: '未找到 Hermes 安装路径' };
      }
      const configPath = path.join(hermesPath, 'config.yaml');
      if (!fs.existsSync(configPath)) {
        return { success: false, error: '未找到 config.yaml' };
      }
      const configContent = fs.readFileSync(configPath, 'utf-8');

      // 解析 YAML 中的 model 配置（简单正则提取，不依赖 yaml 库）
      const apiKeyMatch = configContent.match(/api_key:\s*['"]?([^'"\n]+)['"]?/);
      const baseUrlMatch = configContent.match(/base_url:\s*['"]?([^'"\n]+)['"]?/);
      const modelMatch = configContent.match(/default:\s*['"]?([^'"\n]+)['"]?/);

      const apiKey = apiKeyMatch ? apiKeyMatch[1].trim() : '';
      const baseUrl = baseUrlMatch ? baseUrlMatch[1].trim() : 'https://open.bigmodel.cn/api/paas/v4';
      const model = modelMatch ? modelMatch[1].trim() : 'glm-5.1';

      if (!apiKey) {
        return { success: false, error: 'config.yaml 中未配置 api_key' };
      }

      // 4. 调用 API 翻译
      const translatePrompt = '你是一个资深的旅美20年大模型开发工程师，现在你拿到了一个全英文的网站学习资料，需要将他专业的翻译成中文。翻译的内容要专业，不能胡编。请保持原文的 markdown 格式（标题、代码块、链接等），只翻译文字内容，代码和命令不翻译。';

      // 文档可能很长，截断到合理长度
      const maxInputLen = 30000;
      const inputContent = docContent.length > maxInputLen ? docContent.substring(0, maxInputLen) + '\n\n（文档过长，仅翻译前部分内容）' : docContent;

      const apiResponse = await net.fetch(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: translatePrompt },
            { role: 'user', content: inputContent },
          ],
          temperature: 0.3,
          max_tokens: 8192,
        }),
      });

      if (!apiResponse.ok) {
        const errText = await apiResponse.text();
        return { success: false, error: `翻译 API 调用失败: HTTP ${apiResponse.status} - ${errText.substring(0, 200)}` };
      }

      const apiResult = JSON.parse(await apiResponse.text());
      const translatedContent = apiResult.choices?.[0]?.message?.content || '';

      if (!translatedContent) {
        return { success: false, error: '翻译结果为空' };
      }

      return { success: true, content: translatedContent, originalContent: docContent };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

module.exports = { register };
