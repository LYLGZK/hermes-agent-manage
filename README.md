# Hermes Web Manager

Hermes Agent 的 Web 可视化管理平台。

## 功能特性

- ✅ **配置管理**：可视化编辑 `config.yaml` 和 `.env` 文件
- ✅ **会话管理**：支持 Markdown、代码块、流程图展示
- ✅ **记忆管理**：查看和管理 MEMORY.md、USER.md
- ✅ **技能管理**：查看已安装的技能
- ✅ **日志查看**：实时查看错误日志和网关日志
- ✅ **系统编辑器集成**：点击即可用系统编辑器打开配置文件

## 技术栈

- **Node.js**: v22 (使用 nvm 管理)
- **React**: 18.3 + TypeScript
- **UI**: Ant Design 5 + Tailwind CSS
- **状态管理**: Zustand
- **Markdown**: react-markdown + remark-gfm
- **代码高亮**: react-syntax-highlighter (黑色主题)
- **流程图**: @xyflow/react (支持拖拽交互)
- **桌面应用**: Electron

## 项目结构

```
firebird_hermes_front/
├── electron/             # Electron 主进程
│   ├── main.cjs          # 主进程入口
│   └── preload.cjs       # 预加载脚本
├── src/
│   ├── components/       # React 组件
│   │   ├── Layout/       # 布局组件
│   │   ├── Markdown/    # Markdown 渲染组件
│   │   └── FlowChart/    # 流程图组件
│   ├── pages/            # 页面组件
│   ├── stores/           # Zustand 状态管理
│   ├── types/            # TypeScript 类型定义
│   ├── utils/            # 工具函数
│   └── styles/           # 全局样式
├── SPEC.md               # 项目规范文档
└── package.json
```

## Hermes Agent 目录结构

```
~/.hermes/
├── config.yaml      # 主配置文件
├── .env             # API 密钥
├── SOUL.md          # Agent 身份定义
├── memories/        # 持久化记忆
│   ├── MEMORY.md
│   └── USER.md
├── skills/          # 技能目录
├── sessions/        # 会话存储
├── cron/            # 定时任务
└── logs/            # 日志文件
```

## 安装和运行

### 1. 安装 Node.js v22

```bash
# 使用 nvm 安装
nvm install 22
nvm use 22

# 或直接使用
nvm use 22
```

### 2. 安装依赖

```bash
npm install
```

### 3. 开发模式运行

```bash
# Web 开发模式（不含 Electron）
npm run dev

# Electron 开发模式
npm run dev:electron
```

### 4. 构建桌面应用

```bash
# 构建 Electron 应用
npm run build:electron
```

构建完成后，应用会生成在 `dist-electron` 目录。

## 使用说明

### 首次使用

1. 启动应用后，会自动检测 `~/.hermes` 目录
2. 如果未检测到，可以手动在「设置」页面配置路径
3. 配置好路径后，即可使用所有功能

### Markdown 内容展示

- **高亮文本**：使用 `==高亮内容==` 语法
- **重点文本**：使用 `**重点内容**` 语法（红色加粗）
- **代码块**：自动语法高亮，支持 100+ 编程语言
- **长代码**：超过 15 行自动折叠
- **流程图**：支持 Mermaid 语法

### 配置文件编辑

点击任意配置文件的「用记事本打开」按钮，会使用系统默认编辑器打开文件：
- macOS：VS Code 或默认文本编辑器
- Windows：记事本

## 常见问题

### Q: 提示"找不到 Hermes Agent"
A: 请确认已安装 Hermes Agent，并且配置目录 `~/.hermes` 存在。

### Q: 无法用记事本打开文件
A: 检查 Electron 是否正确安装，或手动在文件管理器中打开。

## License

MIT
