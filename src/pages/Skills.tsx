import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Typography, Space, Tag, Button, Empty, Spin, Collapse, Input, Row, Col, Modal, message, Select } from 'antd'
import { FolderOpenOutlined, SearchOutlined, ImportOutlined, RightOutlined } from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import PageInfo from '../components/Layout/PageInfo'

const { Title, Text } = Typography

export default function SkillsPage() {
  const { skills, hermesPath, loadSkills, installSkill, openInEditor, isLoading } = useHermesStore()
  const navigate = useNavigate()
  const [searchText, setSearchText] = useState('')
  const [importVisible, setImportVisible] = useState(false)
  const [importIdentifier, setImportIdentifier] = useState('')
  const [importCategory, setImportCategory] = useState('')
  const [importing, setImporting] = useState(false)
  const [importMethod, setImportMethod] = useState<'hermes' | 'npx'>('hermes')

  // 解析输入：支持直接粘贴 npx skills add 命令
  const parseIdentifier = (raw: string): string => {
    const trimmed = raw.trim()
    // 匹配 npx skills add <source> [--skill <name>]
    const npxMatch = trimmed.match(/^npx\s+skills\s+add\s+(.+?)(?:\s+--skill\s+(\S+))?$/i)
    if (npxMatch) {
      const repo = npxMatch[1].trim()
      const skillName = npxMatch[2]
      if (skillName) {
        return `${repo}/${skillName}`
      }
      return repo
    }
    return trimmed
  }

  useEffect(() => {
    if (hermesPath) {
      loadSkills()
    }
  }, [hermesPath])

  // 统计数据
  const totalSkills = skills.length
  const enabledSkills = skills.filter(s => s.enabled).length
  const disabledSkills = skills.filter(s => !s.enabled).length

  // 搜索过滤
  const filteredSkills = skills.filter(skill =>
    skill.name.toLowerCase().includes(searchText.toLowerCase()) ||
    skill.description?.toLowerCase().includes(searchText.toLowerCase()) ||
    skill.id.toLowerCase().includes(searchText.toLowerCase())
  )

  // 按分类分组技能
  const groupedSkills = filteredSkills.reduce((acc, skill) => {
    const category = skill.id.includes('/') ? skill.id.split('/')[0] : 'other'
    if (!acc[category]) acc[category] = []
    acc[category].push(skill)
    return acc
  }, {} as Record<string, typeof skills>)

  const handleOpenFolder = async (skillPath: string) => {
    try {
      await openInEditor(skillPath)
    } catch {
      // 忽略错误
    }
  }

  const handleImport = async () => {
    const identifier = parseIdentifier(importIdentifier)
    if (!identifier) {
      message.warning('请输入技能标识符或 npx 安装命令')
      return
    }
    setImporting(true)
    try {
      await installSkill(identifier, importCategory.trim() || undefined, importMethod)
      message.success('技能安装成功')
      setImportVisible(false)
      setImportIdentifier('')
      setImportCategory('')
      setImportMethod('hermes')
    } catch (err: any) {
      message.error(err.message || '安装技能失败')
    } finally {
      setImporting(false)
    }
  }

  if (!hermesPath) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Text type="secondary">请先设置 Hermes 路径</Text>
      </div>
    )
  }

  if (isLoading && skills.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">正在加载技能...</Text>
        </div>
      </div>
    )
  }

  const categoryNames: Record<string, string> = {
    'github': 'GitHub 工作流',
    'software-development': '软件开发',
    'mlops': '机器学习运维',
    'creative': '创意内容',
    'productivity': '生产力工具',
    'research': '学术研究',
    'mcp': 'MCP 集成',
    'media': '媒体处理',
    'autonomous-ai-agents': 'AI Agent',
    'note-taking': '笔记管理',
    'email': '邮件管理',
    'smart-home': '智能家居',
    'social-media': '社交媒体',
    'gaming': '游戏',
    'leisure': '休闲',
    'openclaw-imports': '导入工具',
    'dogfood': '内部测试',
    'apple': 'Apple/macOS',
    'devops': 'DevOps',
    'data-science': '数据科学',
    'red-teaming': '红队测试',
    'other': '其他',
  }

  return (
    <div>
      {/* 页面说明 */}
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: '技能管理说明',
            children: (
              <PageInfo
                title="技能管理"
                description="技能（Skill）是 Hermes Agent 的可复用能力模块，包含特定任务的执行流程、API 调用方式、工具使用方法等。技能以 SKILL.md 文件形式存储，包含 YAML frontmatter 元数据和详细的操作指南。"
                location="~/.hermes/skills/ (按分类目录组织)"
                operations={[
                  '搜索技能：在搜索框输入关键词，可搜索技能名称、描述或 ID',
                  '查看分类：技能按功能分类展示，点击分类展开查看详情',
                  '打开文件夹：点击"打开"按钮在编辑器中查看技能源码',
                  '刷新列表：点击"刷新"按钮重新加载最新技能数据',
                ]}
                tips={[
                  '技能由 Hermes Agent 自动加载，在对话中根据任务类型自动调用',
                  '每个技能包含 SKILL.md 文件，定义了触发条件、执行步骤和注意事项',
                  '技能目录结构：skills/{category}/{skill-name}/SKILL.md',
                ]}
              />
            ),
          },
        ]}
        style={{ marginBottom: 16 }}
      />

      {/* 统计信息 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col>
          <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
            <Space>
              <Text type="secondary">技能总数</Text>
              <Tag color="blue" style={{ fontSize: 14, padding: '2px 8px' }}>
                {totalSkills}
              </Tag>
            </Space>
          </Card>
        </Col>
        <Col>
          <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
            <Space>
              <Text type="secondary">已启用</Text>
              <Tag color="green" style={{ fontSize: 14, padding: '2px 8px' }}>
                {enabledSkills}
              </Tag>
            </Space>
          </Card>
        </Col>
        <Col>
          <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
            <Space>
              <Text type="secondary">已禁用</Text>
              <Tag color="default" style={{ fontSize: 14, padding: '2px 8px' }}>
                {disabledSkills}
              </Tag>
            </Space>
          </Card>
        </Col>
      </Row>

      {/* 标题和搜索 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>
          技能管理
        </Title>
        <Space>
          <Input
            placeholder="搜索技能..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Button onClick={() => loadSkills()}>刷新</Button>
          <Button type="primary" icon={<ImportOutlined />} onClick={() => setImportVisible(true)}>导入技能</Button>
        </Space>
      </div>

      {skills.length === 0 ? (
        <Card variant="borderless">
          <Empty description="暂无技能数据" />
        </Card>
      ) : (
        <Collapse
          defaultActiveKey={Object.keys(groupedSkills)}
          items={Object.entries(groupedSkills).map(([category, categorySkills]) => ({
            key: category,
            label: (
              <Space>
                <Text strong>{categoryNames[category] || category}</Text>
                <Tag>{categorySkills.length}</Tag>
              </Space>
            ),
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size="small">
                {categorySkills.map((skill) => (
                  <Card
                    key={skill.id}
                    size="small"
                    variant="borderless"
                    style={{
                      background: '#1a1a1a',
                      cursor: 'pointer',
                      transition: 'background 0.2s, box-shadow 0.2s',
                    }}
                    hoverable
                    onClick={() => navigate(`/skills/${encodeURIComponent(skill.id)}`)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ flex: 1 }}>
                        <Space>
                          <Tag color={skill.enabled ? 'green' : 'default'}>
                            {skill.enabled ? '已启用' : '已禁用'}
                          </Tag>
                          <Text strong>{skill.name}</Text>
                        </Space>
                        {skill.description && (
                          <div style={{ marginTop: 4 }}>
                            <Text type="secondary" style={{ fontSize: 13 }}>
                              {skill.description}
                            </Text>
                          </div>
                        )}
                      </div>
                      <Space>
                        <Button
                          size="small"
                          icon={<FolderOpenOutlined />}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleOpenFolder(skill.path)
                          }}
                        >
                          打开
                        </Button>
                        <RightOutlined style={{ color: '#666', marginLeft: 4 }} />
                      </Space>
                    </div>
                  </Card>
                ))}
              </Space>
            ),
          }))}
        />
      )}

      {/* 导入技能弹窗 */}
      <Modal
        title="导入技能"
        open={importVisible}
        onOk={handleImport}
        onCancel={() => { setImportVisible(false); setImportIdentifier(''); setImportCategory(''); setImportMethod('hermes') }}
        confirmLoading={importing}
        okText="安装"
        cancelText="取消"
      >
        <div style={{ marginBottom: 12 }}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>选择安装方式</Text>
          <Select
            value={importMethod}
            onChange={setImportMethod}
            style={{ width: '100%' }}
            options={[
              { value: 'hermes', label: 'Hermes Skills Hub (hermes skills install)' },
              { value: 'npx', label: 'skills.sh (npx skills add)' },
            ]}
          />
        </div>
        {importMethod === 'hermes' ? (
          <div style={{ marginBottom: 16 }}>
            <Text type="secondary">输入技能标识符，例如：openai/skills/skill-creator</Text>
          </div>
        ) : (
          <div style={{ marginBottom: 16 }}>
            <Text type="secondary">输入 GitHub 仓库地址或粘贴 npx 命令，例如：vercel-labs/agent-skills 或 npx skills add vercel-labs/agent-skills</Text>
          </div>
        )}
        <Input
          placeholder={importMethod === 'hermes'
            ? '技能标识符 (如 openai/skills/skill-creator)'
            : 'GitHub 仓库或 npx 命令 (如 vercel-labs/agent-skills)'}
          value={importIdentifier}
          onChange={(e) => setImportIdentifier(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        {importMethod === 'hermes' && (
          <Input
            placeholder="分类目录 (可选，如 software-development)"
            value={importCategory}
            onChange={(e) => setImportCategory(e.target.value)}
          />
        )}
      </Modal>
    </div>
  )
}
