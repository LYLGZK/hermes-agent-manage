# Hermes Web Manager - 项目规范

## 1. 项目概述

**项目名称**: Hermes Web Manager
**项目类型**: React + TypeScript 前端应用
**核心功能**: 对 Hermes Agent 进行 Web 可视化管理
**目标用户**: Hermes Agent 用户和开发者

## 2. 技术栈

- **Node 版本**: v22 (使用 nvm 管理)
- **框架**: React 18 + TypeScript + Vite
- **UI 框架**: Ant Design 5.x
- **样式**: Tailwind CSS + SCSS Modules
- **路由**: React Router v6
- **状态管理**: Zustand
- **HTTP 客户端**: Axios
- **Markdown 渲染**: react-markdown + remark-gfm + rehype-highlight
- **代码高亮**: Prism.js (黑色主题)
- **流程图**: React Flow (支持动态交互)
- **图标**: Lucide React

## 3. Hermes Agent 目录结构

```
~/.hermes/
├── config.yaml           # 主配置文件（模型、终端、TTS、压缩等）
├── .env                  # API 密钥和敏感信息
├── auth.json             # OAuth 凭证
├── SOUL.md               # 主代理身份定义
├── state.db              # SQLite 会话数据库
├── memories/             # 持久化记忆
│   ├── MEMORY.md
│   └── USER.md
├── skills/               # 代理创建的技能
├── sessions/             # 网关会话
├── cron/                 # 定时任务
└── logs/                 # 日志文件
    ├── errors.log
    └── gateway.log
```

## 4. 功能模块

### 4.1 启动时自动查找 Hermes Agent

- 查找路径：`~/.hermes/`
- 兼容系统：macOS、Linux、Windows
- 支持自定义路径配置

### 4.2 配置管理

**config.yaml 可视化**:
- 显示所有配置项（模型、终端后端、TTS、压缩等）
- 支持在线编辑
- 支持备份和还原

**.env 可视化**:
- 显示 API 密钥（脱敏显示）
- 支持添加、编辑、删除环境变量
- 安全存储

**配置文件操作**:
- 点击文件名用系统默认编辑器打开（macOS 用 code，Windows 用 notepad）
- 使用 Node.js `child_process.exec` 调用系统命令

### 4.3 Session 管理

**会话列表**:
- 显示所有会话
- 支持搜索和筛选
- 显示会话摘要和创建时间

**会话详情**:
- Markdown 内容渲染
- 代码块高亮（黑色背景、语法高亮、可折叠）
- 流程图交互展示

### 4.4 内容渲染规范

**Markdown 渲染**:
- 支持 GFM 语法
- 支持高亮（==高亮文本==）
- 支持重点（**加粗**、*斜体*）
- 支持表格、列表、引用等

**代码块渲染**:
- 黑色背景 (#1e1e1e)
- 语法高亮（根据语言推断）
- 支持语言标签
- 可折叠展示
- 显示行号

**流程图渲染**:
- 使用 React Flow
- 支持拖拽、缩放
- 支持节点交互
- 支持边操作

## 5. 页面结构

```
/                     # 首页 - 概览
/config               # 配置管理
  /config.yaml        # 主配置文件
  /env                # 环境变量
  /soul               # SOUL.md 编辑
/sessions             # Session 管理
  /:sessionId         # Session 详情
/memories             # 记忆管理
/skills               # 技能管理
/logs                 # 日志查看
/settings             # 设置
```

## 6. 组件设计

### 6.1 布局组件

- `AppLayout`: 主布局（侧边栏 + 内容区）
- `Sidebar`: 导航侧边栏
- `Header`: 顶部导航

### 6.2 功能组件

- `ConfigEditor`: 配置编辑器
- `SessionList`: 会话列表
- `SessionDetail`: 会话详情
- `MarkdownRenderer`: Markdown 渲染器
- `CodeBlock`: 代码块组件
- `FlowChart`: 流程图组件
- `FileOpener`: 文件打开器（调用系统编辑器）

### 6.3 UI 组件

- `Card`: 卡片组件
- `Badge`: 徽章
- `Modal`: 模态框
- `Drawer`: 抽屉
- `Tabs`: 标签页

## 7. 交互设计

### 7.1 文件打开交互

- 点击配置文件时，显示确认对话框
- 确认后使用 `open` 命令（macOS）或 `notepad`（Windows）打开文件
- macOS: `open -a "Visual Studio Code" <path>` 或 `code <path>`
- Windows: `notepad <path>`

### 7.2 Markdown 交互

- 代码块右上角显示语言标签和复制按钮
- 长代码块默认折叠，显示"展开更多"按钮
- 支持高亮文本（黄色背景）
- 支持重点文本（粗体、红色）

### 7.3 流程图交互

- 支持拖拽节点
- 支持缩放和平移
- 支持选择节点查看详情
- 支持添加和删除节点

## 8. 状态管理

使用 Zustand 管理应用状态：

```typescript
interface HermesStore {
  hermesPath: string;           // Hermes 配置路径
  config: HermesConfig;         // 配置文件内容
  sessions: Session[];          // 会话列表
  currentSession: Session | null;
  setHermesPath: (path: string) => void;
  loadConfig: () => Promise<void>;
  loadSessions: () => Promise<void>;
}
```

## 9. API 设计（前端调用本地文件）

使用 Electron 的 IPC 通信或直接的 Node.js fs 模块：

```typescript
// 文件读取
readFile(path: string): Promise<string>
writeFile(path: string, content: string): Promise<void>
listDirectory(path: string): Promise<FileInfo[]>

// 系统操作
openInEditor(path: string): Promise<void>
```

## 10. 验收标准

### 10.1 功能验收

- [ ] 项目启动时自动检测 `~/.hermes` 路径
- [ ] 配置页面正确显示 config.yaml 所有配置项
- [ ] 环境变量页面正确显示 .env 内容（密钥脱敏）
- [ ] 点击配置文件能用系统编辑器打开
- [ ] Session 列表正确加载
- [ ] Session 详情支持 Markdown 渲染
- [ ] 代码块有黑色背景、语法高亮、可折叠
- [ ] 流程图支持拖拽、缩放、交互
- [ ] Markdown 支持高亮和重点显示

### 10.2 视觉验收

- [ ] 使用现代化 UI 框架（Ant Design）
- [ ] 响应式布局
- [ ] 统一的设计语言
- [ ] 代码块样式符合规范（黑色背景）
- [ ] 流程图交互流畅

### 10.3 技术验收

- [ ] 使用 Node v22 构建
- [ ] TypeScript 类型完整
- [ ] 无 console.error
- [ ] 构建成功无警告
