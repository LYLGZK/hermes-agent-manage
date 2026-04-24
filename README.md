# Hermes Web Manager

Hermes Agent 的 Web 可视化管理平台（Web + Electron）。用于统一管理配置、会话、记忆、技能、日志及相关工具能力。

## 特性

- 配置管理：可视化编辑 `config.yaml` 与 `.env`
- 会话管理：支持 Markdown、代码块高亮、流程图展示
- 记忆管理：查看与管理 `MEMORY.md`、`USER.md`
- 技能管理：查看已安装技能
- 日志查看：查看错误日志与网关日志
- 系统编辑器集成：一键用系统默认编辑器打开配置文件

## 技术栈

- Node.js 22
- React 18 + TypeScript
- Vite 5
- Ant Design 5 + Tailwind CSS
- Zustand
- Electron 41
- better-sqlite3 / sql.js

## 环境要求

- Node.js: `>=22`（推荐使用 nvm）
- npm: 随 Node.js 安装
- Hermes Agent 已安装，且存在 `~/.hermes` 目录

可选（推荐）：

```bash
nvm install 22
nvm use 22
```

## 快速开始

```bash
# 1) 安装依赖
npm install

# 2) 启动 Web 开发模式（不含 Electron）
npm run dev

# 3) 启动 Electron 开发模式（另开终端）
npm run dev:electron
```

默认会等待 `http://localhost:3000` 就绪后拉起 Electron。

## 可用脚本

```bash
# 开发
npm run dev
npm run dev:electron

# 构建
npm run build
npm run build:electron
npm run build:mac
npm run build:win
npm run build:all

# 质量检查
npm run lint

# 本地预览
npm run preview
```

## 打包与产物

```bash
npm run build:electron
```

产物输出目录：`dist-electron/`

- macOS: DMG
- Windows: NSIS 安装包
- Linux: AppImage

## 项目结构

```text
firebird_hermes_front/
├── electron/                 # Electron 主进程与 IPC
│   ├── main.cjs
│   ├── preload.cjs
│   └── ipc/
├── src/
│   ├── components/
│   ├── pages/
│   ├── stores/
│   ├── types/
│   └── utils/
├── dist/                     # Web 构建产物
├── dist-electron/            # Electron 打包产物
├── package.json
└── README.md
```

## Hermes 目录说明

```text
~/.hermes/
├── config.yaml
├── .env
├── SOUL.md
├── memories/
│   ├── MEMORY.md
│   └── USER.md
├── skills/
├── sessions/
├── cron/
└── logs/
```

## 使用说明

1. 启动应用后自动检测 `~/.hermes`
2. 若未检测到，可在“设置”页手动配置 Hermes 路径
3. 路径配置完成后即可使用全部功能

Markdown 渲染能力：

- `==高亮==` 高亮文本
- `**重点**` 强调文本
- 代码块语法高亮
- Mermaid 流程图支持

## 常见问题（FAQ）

### 提示“找不到 Hermes Agent”

请确认：

- Hermes Agent 已正确安装
- `~/.hermes` 目录存在且可读

### 无法使用系统编辑器打开文件

请确认：

- Electron 运行正常
- 系统已配置默认文本编辑器

## License

MIT
