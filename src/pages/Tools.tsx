import { useEffect, useState } from 'react'
import { Table, Button, Tag, Space, Modal, Input, message, Tooltip, Popconfirm, Descriptions, Card, Row, Col, Statistic } from 'antd'
import { ToolOutlined, CheckCircleOutlined, CloseCircleOutlined, ExclamationCircleOutlined, DeleteOutlined, ReloadOutlined, CloudDownloadOutlined, EditOutlined } from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import * as hermesService from '../utils/hermesService'
import type { Tool } from '../types'
import PageInfo from '../components/Layout/PageInfo'

const Tools = () => {
  const { tools, loadTools, enableTool, disableTool, importTool, removeTool, updateTool, isLoading } = useHermesStore()
  const [installVisible, setInstallVisible] = useState(false)
  const [installIdentifier, setInstallIdentifier] = useState('')
  const [installing, setInstalling] = useState(false)
  const [detailTool, setDetailTool] = useState<Tool | null>(null)
  const [editVisible, setEditVisible] = useState(false)
  const [editFilePath, setEditFilePath] = useState('')
  const [editContent, setEditContent] = useState('')
  const [editSaving, setEditSaving] = useState(false)

  useEffect(() => {
    loadTools()
  }, [])

  // 统计
  const totalTools = tools.length
  const enabledTools = tools.filter(t => t.enabled).length
  const disabledTools = tools.filter(t => !t.enabled).length
  const errorTools = tools.filter(t => t.error).length

  const handleEnable = async (toolName: string, pluginName: string) => {
    try {
      await enableTool(toolName, pluginName)
      message.success(`工具 "${toolName}" 已启用`)
    } catch (err: any) {
      message.error(err.message || '启用失败')
    }
  }

  const handleDisable = async (toolName: string, pluginName: string) => {
    try {
      await disableTool(toolName, pluginName)
      message.success(`工具 "${toolName}" 已禁用`)
    } catch (err: any) {
      message.error(err.message || '禁用失败')
    }
  }

  const handleInstall = async () => {
    if (!installIdentifier.trim()) {
      message.warning('请输入插件标识符或路径')
      return
    }
    setInstalling(true)
    try {
      await importTool(installIdentifier.trim())
      message.success('工具安装成功')
      setInstallVisible(false)
      setInstallIdentifier('')
    } catch (err: any) {
      message.error(err.message || '安装失败')
    } finally {
      setInstalling(false)
    }
  }

  const handleRemove = async (toolName: string, pluginName: string) => {
    try {
      await removeTool(toolName, pluginName)
      message.success(`工具 "${toolName}" 已删除`)
    } catch (err: any) {
      message.error(err.message || '删除失败')
    }
  }

  const handleUpdate = async (toolName: string, pluginName: string) => {
    try {
      await updateTool(toolName, pluginName)
      message.success(`工具 "${toolName}" 更新成功`)
    } catch (err: any) {
      message.error(err.message || '更新失败')
    }
  }

  // 编辑工具文件
  const handleEditFile = async (filePath: string) => {
    try {
      const content = await hermesService.readToolFile(filePath)
      setEditFilePath(filePath)
      setEditContent(content)
      setEditVisible(true)
    } catch (err: any) {
      message.error(err.message || '读取文件失败')
    }
  }

  const handleSaveFile = async () => {
    setEditSaving(true)
    try {
      await hermesService.writeToolFile(editFilePath, editContent)
      message.success('文件保存成功')
      setEditVisible(false)
      loadTools()
    } catch (err: any) {
      message.error(err.message || '保存失败')
    } finally {
      setEditSaving(false)
    }
  }

  const getSourceTag = (source: string) => {
    const map: Record<string, { color: string; label: string }> = {
      plugin: { color: 'blue', label: '插件' },
      skill: { color: 'green', label: '技能' },
      builtin: { color: 'purple', label: '内置' },
      mcp: { color: 'orange', label: 'MCP' },
      custom: { color: 'cyan', label: '自定义' },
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
      render: (name: string, record: Tool) => (
        <a onClick={() => setDetailTool(record)}>{name}</a>
      ),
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
      title: '所属插件',
      dataIndex: 'pluginName',
      key: 'pluginName',
      width: 120,
      render: (name: string) => name ? <Tag>{name}</Tag> : '-',
    },
    {
      title: '参数',
      key: 'params',
      width: 70,
      align: 'center' as const,
      render: (_: any, record: Tool) => {
        const count = record.parameters?.length || 0
        return count > 0 ? <Tag color="blue">{count}</Tag> : <span style={{ color: '#999' }}>0</span>
      },
    },
    {
      title: '状态',
      key: 'status',
      width: 90,
      render: (_: any, record: Tool) => {
        if (record.error) return <Tag icon={<ExclamationCircleOutlined />} color="error">错误</Tag>
        if (record.enabled) return <Tag icon={<CheckCircleOutlined />} color="success">已启用</Tag>
        return <Tag icon={<CloseCircleOutlined />} color="default">已禁用</Tag>
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 240,
      render: (_: any, record: Tool) => (
        <Space size="small">
          {record.enabled ? (
            <Button size="small" onClick={() => handleDisable(record.name, record.pluginName || '')}>禁用</Button>
          ) : (
            <Button size="small" type="primary" onClick={() => handleEnable(record.name, record.pluginName || '')}>启用</Button>
          )}
          {record.path && (
            <Tooltip title="编辑文件">
              <Button size="small" icon={<EditOutlined />} onClick={() => handleEditFile(record.path)} />
            </Tooltip>
          )}
          <Tooltip title="更新">
            <Button size="small" icon={<ReloadOutlined />} onClick={() => handleUpdate(record.name, record.pluginName || '')} />
          </Tooltip>
          <Popconfirm title={`确定删除工具 "${record.name}"？将删除所属插件。`} onConfirm={() => handleRemove(record.name, record.pluginName || '')}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ padding: 24 }}>
      <PageInfo
        title="工具管理"
        location="~/.hermes/plugins/"
        description="管理 Hermes Agent 的工具，包括启用/禁用、安装、编辑和删除"
        operations={['启用', '禁用', '安装', '编辑', '删除', '更新']}
      />

      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small"><Statistic title="总工具数" value={totalTools} prefix={<ToolOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="已启用" value={enabledTools} valueStyle={{ color: '#52c41a' }} prefix={<CheckCircleOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="已禁用" value={disabledTools} valueStyle={{ color: '#999' }} prefix={<CloseCircleOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="加载错误" value={errorTools} valueStyle={{ color: errorTools > 0 ? '#ff4d4f' : '#999' }} prefix={<ExclamationCircleOutlined />} /></Card>
        </Col>
      </Row>

      {/* 操作栏 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => loadTools()} loading={isLoading}>刷新</Button>
        </Space>
        <Button type="primary" icon={<CloudDownloadOutlined />} onClick={() => setInstallVisible(true)}>安装工具</Button>
      </div>

      {/* 工具列表 */}
      <Table
        columns={columns}
        dataSource={tools}
        rowKey="name"
        loading={isLoading}
        pagination={false}
        size="small"
        locale={{ emptyText: '暂无工具，点击"安装工具"添加' }}
      />

      {/* 安装工具弹窗 */}
      <Modal
        title="安装工具"
        open={installVisible}
        onOk={handleInstall}
        onCancel={() => { setInstallVisible(false); setInstallIdentifier('') }}
        confirmLoading={installing}
        okText="安装"
        cancelText="取消"
      >
        <div style={{ marginBottom: 12 }}>
          输入包含工具的插件标识符，支持以下格式：
        </div>
        <ul style={{ paddingLeft: 20, marginBottom: 16, color: '#666', fontSize: 13 }}>
          <li>Pip 包名: <code>hermes-plugin-xxx</code></li>
          <li>Git 仓库: <code>git+https://github.com/user/plugin.git</code></li>
          <li>本地路径: <code>/path/to/plugin</code></li>
        </ul>
        <Input
          placeholder="例如: hermes-plugin-xxx 或 /path/to/plugin"
          value={installIdentifier}
          onChange={e => setInstallIdentifier(e.target.value)}
          onPressEnter={handleInstall}
        />
      </Modal>

      {/* 工具详情弹窗 */}
      <Modal
        title={detailTool ? `工具详情 - ${detailTool.name}` : '工具详情'}
        open={!!detailTool}
        onCancel={() => setDetailTool(null)}
        footer={null}
        width={640}
      >
        {detailTool && (
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="名称">{detailTool.name}</Descriptions.Item>
            <Descriptions.Item label="版本">{detailTool.version || '-'}</Descriptions.Item>
            <Descriptions.Item label="来源">{getSourceTag(detailTool.source)}</Descriptions.Item>
            <Descriptions.Item label="所属插件">{detailTool.pluginName || '-'}</Descriptions.Item>
            <Descriptions.Item label="状态">
              {detailTool.error
                ? <Tag color="error">错误: {detailTool.error}</Tag>
                : detailTool.enabled
                  ? <Tag color="success">已启用</Tag>
                  : <Tag>已禁用</Tag>
              }
            </Descriptions.Item>
            <Descriptions.Item label="参数数量">{detailTool.parameters?.length || 0}</Descriptions.Item>
            <Descriptions.Item label="描述" span={2}>{detailTool.description || '-'}</Descriptions.Item>
            <Descriptions.Item label="文件路径" span={2}>
              <code style={{ fontSize: 12 }}>{detailTool.path}</code>
              {detailTool.path && (
                <Button size="small" type="link" icon={<EditOutlined />} onClick={() => { setDetailTool(null); handleEditFile(detailTool.path) }}>编辑</Button>
              )}
            </Descriptions.Item>
            {detailTool.category && (
              <Descriptions.Item label="分类" span={2}><Tag color="blue">{detailTool.category}</Tag></Descriptions.Item>
            )}
            {detailTool.parameters && detailTool.parameters.length > 0 && (
              <Descriptions.Item label="参数列表" span={2}>
                {detailTool.parameters.map(p => (
                  <Tag key={p.name} color={p.required ? 'orange' : 'default'}>
                    {p.name}: {p.type}{p.required ? ' (必填)' : ''}
                  </Tag>
                ))}
              </Descriptions.Item>
            )}
            {detailTool.createdAt && (
              <Descriptions.Item label="创建时间">{new Date(detailTool.createdAt).toLocaleString()}</Descriptions.Item>
            )}
            {detailTool.updatedAt && (
              <Descriptions.Item label="更新时间">{new Date(detailTool.updatedAt).toLocaleString()}</Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>

      {/* 编辑文件弹窗 */}
      <Modal
        title={`编辑文件 - ${editFilePath.split('/').pop()}`}
        open={editVisible}
        onOk={handleSaveFile}
        onCancel={() => setEditVisible(false)}
        confirmLoading={editSaving}
        okText="保存"
        cancelText="取消"
        width={720}
        styles={{ body: { maxHeight: '60vh', overflow: 'auto' } }}
      >
        <div style={{ marginBottom: 8, color: '#888', fontSize: 12 }}>{editFilePath}</div>
        <Input.TextArea
          value={editContent}
          onChange={e => setEditContent(e.target.value)}
          rows={20}
          style={{ fontFamily: 'monospace', fontSize: 13 }}
        />
      </Modal>
    </div>
  )
}

export default Tools
