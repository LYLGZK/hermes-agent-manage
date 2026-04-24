import { useState } from 'react'
import { Layout, Menu, Button, Space } from 'antd'
import { LinkOutlined } from '@ant-design/icons'

const { Sider } = Layout

// 文档导航数据 - 来自 hermes-agent.nousresearch.com
const DOC_BASE = 'https://hermes-agent.nousresearch.com'

interface DocItem {
  key: string
  label: string
  url: string
}

interface DocGroup {
  key: string
  label: string
  children: DocItem[]
}

const docNavigation: DocGroup[] = [
  {
    key: 'getting-started',
    label: '入门指南',
    children: [
      { key: 'quickstart', label: '快速开始', url: '/docs/getting-started/quickstart' },
      { key: 'installation', label: '安装', url: '/docs/getting-started/installation' },
      { key: 'android-termux', label: 'Android/Termux', url: '/docs/getting-started/android-termux' },
      { key: 'nix-setup', label: 'Nix & NixOS', url: '/docs/getting-started/nix-nixos-setup' },
      { key: 'updating', label: '更新与卸载', url: '/docs/getting-started/updating-and-uninstalling' },
      { key: 'learning-path', label: '学习路径', url: '/docs/getting-started/learning-path' },
    ],
  },
  {
    key: 'user-guide',
    label: '用户指南',
    children: [
      { key: 'cli', label: 'CLI 接口', url: '/docs/user-guide/cli' },
      { key: 'tui', label: 'TUI', url: '/docs/user-guide/tui' },
      { key: 'configuration', label: '配置', url: '/docs/user-guide/configuration' },
      { key: 'sessions', label: '会话', url: '/docs/user-guide/sessions' },
      { key: 'profiles', label: '配置文件', url: '/docs/user-guide/profiles' },
      { key: 'git-worktrees', label: 'Git Worktrees', url: '/docs/user-guide/git-worktrees' },
      { key: 'docker', label: 'Docker', url: '/docs/user-guide/docker' },
      { key: 'security', label: '安全', url: '/docs/user-guide/security' },
      { key: 'checkpoints', label: '检查点与回滚', url: '/docs/user-guide/checkpoints-and-rollback' },
    ],
  },
  {
    key: 'features',
    label: '功能',
    children: [
      { key: 'features-overview', label: '功能概览', url: '/docs/user-guide/features/overview' },
      { key: 'tool-gateway', label: '工具网关', url: '/docs/user-guide/features/tool-gateway' },
      { key: 'mcp', label: 'MCP', url: '/docs/user-guide/features/mcp' },
      { key: 'acp-editor', label: 'ACP 编辑器集成', url: '/docs/user-guide/features/acp-editor-integration' },
      { key: 'api-server', label: 'API 服务', url: '/docs/user-guide/features/api-server' },
      { key: 'honcho-memory', label: 'Honcho 记忆', url: '/docs/user-guide/features/honcho-memory' },
      { key: 'provider-routing', label: 'Provider 路由', url: '/docs/user-guide/features/provider-routing' },
      { key: 'fallback-providers', label: '备用 Provider', url: '/docs/user-guide/features/fallback-providers' },
      { key: 'credential-pools', label: '凭据池', url: '/docs/user-guide/features/credential-pools' },
    ],
  },
  {
    key: 'messaging',
    label: '消息网关',
    children: [
      { key: 'telegram', label: 'Telegram', url: '/docs/user-guide/messaging/telegram' },
      { key: 'discord', label: 'Discord', url: '/docs/user-guide/messaging/discord' },
      { key: 'slack', label: 'Slack', url: '/docs/user-guide/messaging/slack' },
      { key: 'whatsapp', label: 'WhatsApp', url: '/docs/user-guide/messaging/whatsapp' },
      { key: 'signal', label: 'Signal', url: '/docs/user-guide/messaging/signal' },
      { key: 'email', label: 'Email', url: '/docs/user-guide/messaging/email' },
      { key: 'sms-twilio', label: 'SMS (Twilio)', url: '/docs/user-guide/messaging/sms-twilio' },
      { key: 'home-assistant', label: 'Home Assistant', url: '/docs/user-guide/messaging/home-assistant' },
      { key: 'mattermost', label: 'Mattermost', url: '/docs/user-guide/messaging/mattermost' },
      { key: 'matrix', label: 'Matrix', url: '/docs/user-guide/messaging/matrix' },
      { key: 'dingtalk', label: '钉钉', url: '/docs/user-guide/messaging/dingtalk' },
      { key: 'feishu', label: '飞书', url: '/docs/user-guide/messaging/feishu-lark' },
      { key: 'wecom', label: '企业微信', url: '/docs/user-guide/messaging/wecom' },
      { key: 'wecom-callback', label: '企业微信回调', url: '/docs/user-guide/messaging/wecom-callback' },
      { key: 'weixin', label: '微信', url: '/docs/user-guide/messaging/weixin' },
      { key: 'imessage', label: 'iMessage', url: '/docs/user-guide/messaging/bluebubbles-imessage' },
      { key: 'qq-bot', label: 'QQ 机器人', url: '/docs/user-guide/messaging/qq-bot' },
      { key: 'open-webui', label: 'Open WebUI', url: '/docs/user-guide/messaging/open-webui' },
      { key: 'webhooks', label: 'Webhooks', url: '/docs/user-guide/messaging/webhooks' },
    ],
  },
  {
    key: 'integrations',
    label: '集成',
    children: [
      { key: 'integrations-overview', label: '集成概览', url: '/docs/integrations/overview' },
      { key: 'ai-providers', label: 'AI Provider', url: '/docs/integrations/ai-providers' },
    ],
  },
  {
    key: 'skills',
    label: '技能',
    children: [
      { key: 'skills-hub', label: '技能中心', url: '/docs/skills' },
    ],
  },
  {
    key: 'guides',
    label: '指南',
    children: [
      { key: 'tips', label: '技巧与最佳实践', url: '/docs/guides/tips-and-best-practices' },
      { key: 'local-llm-mac', label: 'Mac 本地 LLM', url: '/docs/guides/run-local-llms-on-mac' },
      { key: 'delegation', label: '委托与并行工作', url: '/docs/guides/delegation-and-parallel-work' },
      { key: 'github-pr-review', label: 'GitHub PR Review Agent', url: '/docs/guides/tutorial-github-pr-review-agent' },
      { key: 'github-pr-webhook', label: 'GitHub PR Webhook', url: '/docs/guides/github-pr-reviews-via-webhook' },
      { key: 'migrate-openclaw', label: '从 OpenClaw 迁移', url: '/docs/guides/migrate-from-openclaw' },
      { key: 'aws-bedrock', label: 'AWS Bedrock', url: '/docs/guides/aws-bedrock' },
    ],
  },
  {
    key: 'developer-guide',
    label: '开发者指南',
    children: [
      { key: 'contributing', label: '贡献', url: '/docs/developer-guide/contributing' },
    ],
  },
  {
    key: 'reference',
    label: '参考',
    children: [
      { key: 'cli-commands', label: 'CLI 命令', url: '/docs/reference/cli-commands' },
      { key: 'slash-commands', label: '斜杠命令', url: '/docs/reference/slash-commands' },
      { key: 'profile-commands', label: 'Profile 命令', url: '/docs/reference/profile-commands' },
      { key: 'env-variables', label: '环境变量', url: '/docs/reference/environment-variables' },
      { key: 'built-in-tools', label: '内置工具', url: '/docs/reference/built-in-tools' },
      { key: 'toolsets', label: '工具集', url: '/docs/reference/toolsets' },
      { key: 'mcp-config', label: 'MCP 配置', url: '/docs/reference/mcp-config' },
      { key: 'bundled-skills', label: '内置技能目录', url: '/docs/reference/bundled-skills-catalog' },
      { key: 'optional-skills', label: '可选技能目录', url: '/docs/reference/optional-skills-catalog' },
      { key: 'faq', label: 'FAQ 与故障排除', url: '/docs/reference/faq-and-troubleshooting' },
    ],
  },
]

// Ant Design Menu 格式
const menuItems = docNavigation.map(group => ({
  key: group.key,
  label: group.label,
  children: group.children.map(item => ({
    key: item.key,
    label: item.label,
  })),
}))

// key -> url 映射
const keyUrlMap: Record<string, string> = {}
docNavigation.forEach(group => {
  group.children.forEach(item => {
    keyUrlMap[item.key] = item.url
  })
})

export default function LearnCenterPage() {
  const [selectedKey, setSelectedKey] = useState<string>('quickstart')

  const handleMenuClick = (info: { key: string }) => {
    setSelectedKey(info.key)
  }
  const currentUrl = DOC_BASE + (keyUrlMap[selectedKey] || '/docs/getting-started/quickstart')

  return (
    <div style={{ height: '100%', display: 'flex' }}>
      <Sider
        width={240}
        style={{
          background: '#fff',
          borderRight: '1px solid #f0f0f0',
          overflowY: 'auto',
        }}
      >
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          onClick={handleMenuClick}
          items={menuItems}
          style={{ borderRight: 0, height: '100%' }}
          defaultOpenKeys={['getting-started']}
        />
      </Sider>
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <div style={{
          position: 'absolute',
          top: 0,
          right: 0,
          zIndex: 10,
          padding: '8px 12px',
        }}>
        </div>
        <iframe
          src={currentUrl}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block',
          }}
          sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
          title="Hermes 文档"
        />
      </div>
    </div>
  )
}
