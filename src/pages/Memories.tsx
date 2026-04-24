import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Popconfirm,
  message,
  Tooltip,
  Typography,
  Empty,
  Tabs,
  Descriptions,
  Alert,
  Badge,
  Collapse,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  FileTextOutlined,
  UserOutlined,
  EyeOutlined,
  ExperimentOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { useHermesStore } from '../stores/hermesStore'
import type { Memory } from '../types'
import PageInfo from '../components/Layout/PageInfo'
import { createLogger } from '../utils/logger'

const log = createLogger('Memories')

dayjs.extend(relativeTime)

const { Text } = Typography
const { TextArea } = Input

const Memories: React.FC = () => {
  const [memories, setMemories] = useState<Memory[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null)
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null)
  const [content, setContent] = useState('')
  const [form] = Form.useForm()
  const { hermesPath } = useHermesStore()

  // 检测是否在 Electron 模式下运行
  const isElectron = typeof window !== 'undefined' && window.electronAPI

  const loadMemories = async () => {
    if (!isElectron) {
      message.warning('请使用 Electron 模式运行应用')
      return
    }
    setLoading(true)
    try {
      log.debug('Calling getMemories API...')
      const result = await (window.electronAPI as any).getMemories()
      log.debug('getMemories result:', result)
      setMemories(result || [])
    } catch (error: any) {
      log.error('加载记忆失败:', error)
      message.error(`加载记忆失败: ${error?.message || '未知错误'}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hermesPath && isElectron) {
      loadMemories()
    }
  }, [hermesPath, isElectron])

  const handleCreate = (type: 'MEMORY' | 'USER') => {
    setEditingMemory(null)
    const name = type === 'USER' ? 'USER.md' : 'MEMORY.md'
    setContent('')
    form.setFieldsValue({ name, type })
    setModalVisible(true)
  }

  const handleEdit = (memory: Memory) => {
    setEditingMemory(memory)
    setContent(memory.content || '')
    form.setFieldsValue({
      name: memory.name,
      type: memory.type,
    })
    setModalVisible(true)
  }

  const handleView = (memory: Memory) => {
    setSelectedMemory(memory)
    setDetailVisible(true)
  }

  const handleSave = async () => {
    try {
      await form.validateFields()
      const name = form.getFieldValue('name')
      const type = form.getFieldValue('type')
      
      const memory: Memory = {
        id: editingMemory?.id || name,
        name,
        type,
        content,
        createdAt: editingMemory?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      const result = await (window.electronAPI as any).saveMemory(memory)
      if (result.success) {
        message.success(editingMemory ? '记忆已更新' : '记忆已创建')
        setModalVisible(false)
        loadMemories()
        
        // 记录操作日志
        await (window.electronAPI as any).addOperationLog({
          actionType: editingMemory ? 'update' : 'create',
          targetType: 'memory',
          targetId: memory.id,
          targetName: name,
          beforeValue: result.beforeContent,
          afterValue: content,
          details: `记忆文件 ${name} 已${editingMemory ? '更新' : '创建'}`,
        })
      } else {
        message.error(result.error || '保存失败')
      }
    } catch (error) {
      log.error('表单验证失败:', error)
    }
  }

  const handleDelete = async (memory: Memory) => {
    try {
      const result = await (window.electronAPI as any).deleteMemory(memory.id, memory.name)
      if (result.success) {
        message.success('记忆已删除')
        loadMemories()
        
        // 记录操作日志
        await (window.electronAPI as any).addOperationLog({
          actionType: 'delete',
          targetType: 'memory',
          targetId: memory.id,
          targetName: memory.name,
          beforeValue: result.beforeContent,
          afterValue: null,
          details: `记忆文件 ${memory.name} 已删除`,
        })
      } else {
        message.error(result.error || '删除失败')
      }
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleOpenInEditor = async (memory: Memory) => {
    if (memory.path) {
      if (!window.electronAPI) {
        message.error('请使用 Electron 模式运行应用以使用此功能')
        return
      }
      await (window.electronAPI as any).openInEditor(memory.path)
    }
  }

  const getMemoryIcon = (type: string) => {
    return type === 'USER' ? <UserOutlined /> : <ExperimentOutlined />
  }

  const getTypeTag = (type: string) => {
    return type === 'USER' ? (
      <Tag color="blue">用户信息</Tag>
    ) : (
      <Tag color="green">系统记忆</Tag>
    )
  }

  const memoryFiles = memories.filter(m => m.type === 'MEMORY')
  const userFiles = memories.filter(m => m.type === 'USER')

  const columns: ColumnsType<Memory> = [
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type) => (
        <Space>
          {getMemoryIcon(type)}
          {getTypeTag(type)}
        </Space>
      ),
    },
    {
      title: '文件名',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <Text code>{name}</Text>,
    },
    {
      title: '大小',
      dataIndex: 'size',
      key: 'size',
      width: 100,
      render: (size) => {
        if (!size) return '-'
        if (size < 1024) return `${size} B`
        if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
        return `${(size / (1024 * 1024)).toFixed(1)} MB`
      },
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (date) => dayjs(date).fromNow(),
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Tooltip title="查看">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => handleView(record)}
            />
          </Tooltip>
          <Tooltip title="编辑">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          {record.path && (
            <Tooltip title="用编辑器打开">
              <Button
                type="text"
                icon={<FileTextOutlined />}
                onClick={() => handleOpenInEditor(record)}
              />
            </Tooltip>
          )}
          <Popconfirm
            title="确定删除此记忆？"
            description="删除后可撤回"
            onConfirm={() => handleDelete(record)}
            okText="确定"
            cancelText="取消"
          >
            <Tooltip title="删除">
              <Button type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  if (!hermesPath) {
    return (
      <Card>
        <Empty description="请先设置 Hermes 路径" />
      </Card>
    )
  }

  const tabItems = [
    {
      key: 'all',
      label: (
        <Space>
          全部 <Badge count={memories.length} size="small" />
        </Space>
      ),
      children: (
        <Table
          columns={columns}
          dataSource={memories}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      ),
    },
    {
      key: 'memory',
      label: (
        <Space>
          <ExperimentOutlined /> 系统记忆 <Badge count={memoryFiles.length} size="small" />
        </Space>
      ),
      children: (
        <Table
          columns={columns}
          dataSource={memoryFiles}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      ),
    },
    {
      key: 'user',
      label: (
        <Space>
          <UserOutlined /> 用户信息 <Badge count={userFiles.length} size="small" />
        </Space>
      ),
      children: (
        <Table
          columns={columns}
          dataSource={userFiles}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {/* 页面说明 */}
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: '记忆管理说明',
            children: (
              <PageInfo
                title="记忆管理"
                description="记忆（Memory）是 Hermes Agent 的持久化知识存储，分为系统记忆和用户信息两种类型。系统记忆记录 Agent 学习到的知识和经验，用户信息存储用户的偏好、习惯等个人设置。这些信息会在对话中自动注入，帮助 Agent 提供更个性化的服务。"
                location="~/.hermes/memory/ (MEMORY.md) 和 ~/.hermes/ (USER.md)"
                operations={[
                  '查看记忆：点击眼睛图标查看记忆内容详情',
                  '编辑记忆：点击编辑图标修改记忆内容',
                  '新建记忆：点击"新建"按钮创建新的记忆文件',
                  '打开文件：点击文件图标在编辑器中打开源文件',
                  '删除记忆：点击删除图标删除记忆（可撤回）',
                ]}
                tips={[
                  '系统记忆（MEMORY.md）：存储 Agent 的知识和经验',
                  '用户信息（USER.md）：存储用户的个人偏好和设置',
                  '记忆内容会在每次对话开始时自动注入到上下文中',
                ]}
              />
            ),
          },
        ]}
        style={{ marginBottom: 16 }}
      />
      <Card
        title={
          <Space>
            <ExperimentOutlined />
            <span>记忆管理</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadMemories} loading={loading}>
              刷新
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => handleCreate('MEMORY')}
            >
              新建记忆
            </Button>
            <Button icon={<PlusOutlined />} onClick={() => handleCreate('USER')}>
              新建用户信息
            </Button>
          </Space>
        }
      >
        <Alert
          message="记忆说明"
          description={
            <div className="text-sm">
              <p>• <b>系统记忆 (MEMORY.md)</b>：存储 Agent 的长期记忆和知识</p>
              <p>• <b>用户信息 (USER.md)</b>：存储用户偏好、背景信息等</p>
              <p>• 记忆内容会在每次会话中被自动加载，帮助 Agent 理解上下文</p>
            </div>
          }
          type="info"
          showIcon
          className="mb-4"
        />

        <Tabs items={tabItems} />
      </Card>

      {/* 创建/编辑 Modal */}
      <Modal
        title={editingMemory ? '编辑记忆' : '创建记忆'}
        open={modalVisible}
        onOk={handleSave}
        onCancel={() => setModalVisible(false)}
        width={800}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Space style={{ width: '100%' }}>
            <Form.Item
              name="name"
              label="文件名"
              rules={[{ required: true, message: '请输入文件名' }]}
            >
              <Input
                placeholder="MEMORY.md 或 USER.md"
                disabled={!!editingMemory}
                style={{ width: 200 }}
              />
            </Form.Item>

            <Form.Item name="type" label="类型">
              <Input disabled style={{ width: 100 }} />
            </Form.Item>
          </Space>

          <Form.Item label="内容">
            <TextArea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="输入记忆内容..."
              rows={15}
              className="font-mono text-sm"
            />
          </Form.Item>

          <Alert
            message="提示"
            description="记忆内容支持 Markdown 格式，可使用编辑器打开进行更丰富的编辑"
            type="info"
            showIcon
          />
        </Form>
      </Modal>

      {/* 详情 Modal */}
      <Modal
        title={
          <Space>
            {selectedMemory && getMemoryIcon(selectedMemory.type)}
            <span>{selectedMemory?.name}</span>
          </Space>
        }
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>,
          <Button
            key="edit"
            type="primary"
            icon={<EditOutlined />}
            onClick={() => {
              setDetailVisible(false)
              if (selectedMemory) handleEdit(selectedMemory)
            }}
          >
            编辑
          </Button>,
        ]}
        width={900}
      >
        {selectedMemory && (
          <>
            <Descriptions column={2} size="small" className="mb-4">
              <Descriptions.Item label="类型">
                {getTypeTag(selectedMemory.type)}
              </Descriptions.Item>
              <Descriptions.Item label="大小">
                {selectedMemory.size
                  ? `${(selectedMemory.size / 1024).toFixed(1)} KB`
                  : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="创建时间">
                {dayjs(selectedMemory.createdAt).format('YYYY-MM-DD HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="更新时间">
                {dayjs(selectedMemory.updatedAt).format('YYYY-MM-DD HH:mm:ss')}
              </Descriptions.Item>
            </Descriptions>
            <div className="bg-gray-900 text-gray-100 p-4 rounded-lg">
              <pre className="whitespace-pre-wrap text-sm font-mono">
                {selectedMemory.content}
              </pre>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}

export default Memories
