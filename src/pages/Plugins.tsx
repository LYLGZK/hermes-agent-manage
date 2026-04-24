import { useEffect, useState } from 'react'
import { Table, Button, Tag, Space, Modal, Input, message, Tooltip, Popconfirm, Descriptions, Card, Row, Col, Statistic } from 'antd'
import { AppstoreOutlined, CheckCircleOutlined, CloseCircleOutlined, ExclamationCircleOutlined, DeleteOutlined, ReloadOutlined, CloudDownloadOutlined } from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import type { Plugin } from '../types'
import PageInfo from '../components/Layout/PageInfo'

const Plugins = () => {
  const { plugins, loadPlugins, enablePlugin, disablePlugin, installPlugin, removePlugin, updatePlugin, isLoading } = useHermesStore()
  const [installVisible, setInstallVisible] = useState(false)
  const [installIdentifier, setInstallIdentifier] = useState('')
  const [installing, setInstalling] = useState(false)
  const [detailPlugin, setDetailPlugin] = useState<Plugin | null>(null)

  useEffect(() => {
    loadPlugins()
  }, [])

  // 统计
  const totalPlugins = plugins.length
  const enabledPlugins = plugins.filter(p => p.enabled).length
  const disabledPlugins = plugins.filter(p => !p.enabled).length
  const errorPlugins = plugins.filter(p => p.error).length

  const handleEnable = async (name: string) => {
    try {
      await enablePlugin(name)
      message.success(`插件 "${name}" 已启用`)
    } catch (err: any) {
      message.error(err.message || '启用失败')
    }
  }

  const handleDisable = async (name: string) => {
    try {
      await disablePlugin(name)
      message.success(`插件 "${name}" 已禁用`)
    } catch (err: any) {
      message.error(err.message || '禁用失败')
    }
  }

  const handleInstall = async () => {
    if (!installIdentifier.trim()) {
      message.warning('请输入插件标识符')
      return
    }
    setInstalling(true)
    try {
      await installPlugin(installIdentifier.trim())
      message.success('插件安装成功')
      setInstallVisible(false)
      setInstallIdentifier('')
    } catch (err: any) {
      message.error(err.message || '安装失败')
    } finally {
      setInstalling(false)
    }
  }

  const handleRemove = async (name: string) => {
    try {
      await removePlugin(name)
      message.success(`插件 "${name}" 已删除`)
    } catch (err: any) {
      message.error(err.message || '删除失败')
    }
  }

  const handleUpdate = async (name: string) => {
    try {
      await updatePlugin(name)
      message.success(`插件 "${name}" 更新成功`)
    } catch (err: any) {
      message.error(err.message || '更新失败')
    }
  }

  const getSourceTag = (source: string) => {
    const map: Record<string, { color: string; label: string }> = {
      user: { color: 'blue', label: '用户' },
      project: { color: 'green', label: '项目' },
      entrypoint: { color: 'purple', label: 'Pip' },
      git: { color: 'orange', label: 'Git' },
      local: { color: 'cyan', label: '本地' },
    }
    const cfg = map[source] || { color: 'default', label: source }
    return <Tag color={cfg.color}>{cfg.label}</Tag>
  }

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 160,
      render: (name: string, record: Plugin) => (
        <a onClick={() => setDetailPlugin(record)}>{name}</a>
      ),
    },
    {
      title: '版本',
      dataIndex: 'version',
      key: 'version',
      width: 80,
      render: (v: string) => v ? <Tag>{v}</Tag> : '-',
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '来源',
      dataIndex: 'source',
      key: 'source',
      width: 80,
      render: (source: string) => getSourceTag(source),
    },
    {
      title: '状态',
      key: 'status',
      width: 80,
      render: (_: any, record: Plugin) => {
        if (record.error) return <Tag icon={<ExclamationCircleOutlined />} color="error">错误</Tag>
        if (record.enabled) return <Tag icon={<CheckCircleOutlined />} color="success">已启用</Tag>
        return <Tag icon={<CloseCircleOutlined />} color="default">已禁用</Tag>
      },
    },
    {
      title: '工具',
      dataIndex: 'tools',
      key: 'tools',
      width: 60,
      align: 'center' as const,
      render: (n: number) => n > 0 ? <Tag color="blue">{n}</Tag> : <span style={{ color: '#999' }}>0</span>,
    },
    {
      title: '钩子',
      dataIndex: 'hooks',
      key: 'hooks',
      width: 60,
      align: 'center' as const,
      render: (n: number) => n > 0 ? <Tag color="purple">{n}</Tag> : <span style={{ color: '#999' }}>0</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: Plugin) => (
        <Space size="small">
          {record.enabled ? (
            <Button size="small" onClick={() => handleDisable(record.name)}>禁用</Button>
          ) : (
            <Button size="small" type="primary" onClick={() => handleEnable(record.name)}>启用</Button>
          )}
          <Tooltip title="更新">
            <Button size="small" icon={<ReloadOutlined />} onClick={() => handleUpdate(record.name)} />
          </Tooltip>
          <Popconfirm title={`确定删除插件 "${record.name}"？`} onConfirm={() => handleRemove(record.name)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ padding: 24 }}>
      <PageInfo
        title="插件管理"
        location="~/.hermes/plugins/"
        description="管理 Hermes Agent 的插件，包括启用/禁用、安装、删除和更新"
        operations={['启用', '禁用', '安装', '删除', '更新']}
      />

      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small"><Statistic title="总插件数" value={totalPlugins} prefix={<AppstoreOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="已启用" value={enabledPlugins} valueStyle={{ color: '#52c41a' }} prefix={<CheckCircleOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="已禁用" value={disabledPlugins} valueStyle={{ color: '#999' }} prefix={<CloseCircleOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="加载错误" value={errorPlugins} valueStyle={{ color: errorPlugins > 0 ? '#ff4d4f' : '#999' }} prefix={<ExclamationCircleOutlined />} /></Card>
        </Col>
      </Row>

      {/* 操作栏 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => loadPlugins()} loading={isLoading}>刷新</Button>
        </Space>
        <Button type="primary" icon={<CloudDownloadOutlined />} onClick={() => setInstallVisible(true)}>安装插件</Button>
      </div>

      {/* 插件列表 */}
      <Table
        columns={columns}
        dataSource={plugins}
        rowKey="name"
        loading={isLoading}
        pagination={false}
        size="small"
        locale={{ emptyText: '暂无插件，点击"安装插件"添加' }}
      />

      {/* 安装插件弹窗 */}
      <Modal
        title="安装插件"
        open={installVisible}
        onOk={handleInstall}
        onCancel={() => { setInstallVisible(false); setInstallIdentifier('') }}
        confirmLoading={installing}
        okText="安装"
        cancelText="取消"
      >
        <div style={{ marginBottom: 12 }}>
          输入插件标识符，支持以下格式：
        </div>
        <ul style={{ paddingLeft: 20, marginBottom: 16, color: '#666', fontSize: 13 }}>
          <li>Pip 包名: <code>hermes-plugin-xxx</code></li>
          <li>Git 仓库: <code>git+https://github.com/user/plugin.git</code></li>
          <li>本地路径: <code>/path/to/plugin</code></li>
        </ul>
        <Input
          placeholder="例如: hermes-plugin-xxx"
          value={installIdentifier}
          onChange={e => setInstallIdentifier(e.target.value)}
          onPressEnter={handleInstall}
        />
      </Modal>

      {/* 插件详情弹窗 */}
      <Modal
        title={detailPlugin ? `插件详情 - ${detailPlugin.name}` : '插件详情'}
        open={!!detailPlugin}
        onCancel={() => setDetailPlugin(null)}
        footer={null}
        width={640}
      >
        {detailPlugin && (
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="名称">{detailPlugin.name}</Descriptions.Item>
            <Descriptions.Item label="版本">{detailPlugin.version || '-'}</Descriptions.Item>
            <Descriptions.Item label="来源">{getSourceTag(detailPlugin.source)}</Descriptions.Item>
            <Descriptions.Item label="状态">
              {detailPlugin.error
                ? <Tag color="error">错误: {detailPlugin.error}</Tag>
                : detailPlugin.enabled
                  ? <Tag color="success">已启用</Tag>
                  : <Tag>已禁用</Tag>
              }
            </Descriptions.Item>
            <Descriptions.Item label="描述" span={2}>{detailPlugin.description || '-'}</Descriptions.Item>
            <Descriptions.Item label="路径" span={2}><code style={{ fontSize: 12 }}>{detailPlugin.path}</code></Descriptions.Item>
            <Descriptions.Item label="注册工具数">{detailPlugin.tools}</Descriptions.Item>
            <Descriptions.Item label="注册钩子数">{detailPlugin.hooks}</Descriptions.Item>
            {detailPlugin.providesTools && detailPlugin.providesTools.length > 0 && (
              <Descriptions.Item label="提供的工具" span={2}>
                {detailPlugin.providesTools.map(t => <Tag key={t} color="blue">{t}</Tag>)}
              </Descriptions.Item>
            )}
            {detailPlugin.providesHooks && detailPlugin.providesHooks.length > 0 && (
              <Descriptions.Item label="提供的钩子" span={2}>
                {detailPlugin.providesHooks.map(h => <Tag key={h} color="purple">{h}</Tag>)}
              </Descriptions.Item>
            )}
            {detailPlugin.requiresEnv && detailPlugin.requiresEnv.length > 0 && (
              <Descriptions.Item label="所需环境变量" span={2}>
                {detailPlugin.requiresEnv.map(e => <Tag key={e} color="orange">{e}</Tag>)}
              </Descriptions.Item>
            )}
            {detailPlugin.author && (
              <Descriptions.Item label="作者" span={2}>{detailPlugin.author}</Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  )
}

export default Plugins
