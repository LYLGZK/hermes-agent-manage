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
  Select,
  Switch,
  Popconfirm,
  message,
  Tooltip,
  Typography,
  Empty,
  Collapse,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ClockCircleOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { useHermesStore } from '../stores/hermesStore'
import type { ScheduledTask } from '../types'
import PageInfo from '../components/Layout/PageInfo'
import { createLogger } from '../utils/logger'

const log = createLogger('ScheduledTasks')

dayjs.extend(relativeTime)

const { Text } = Typography

// 预设的 cron 表达式选项
const CRON_PRESETS = [
  { label: '每小时', value: '0 * * * *' },
  { label: '每天凌晨', value: '0 0 * * *' },
  { label: '每天中午', value: '0 12 * * *' },
  { label: '每周一', value: '0 0 * * 1' },
  { label: '每月1号', value: '0 0 1 * *' },
  { label: '每5分钟', value: '*/5 * * * *' },
  { label: '每15分钟', value: '*/15 * * * *' },
  { label: '每30分钟', value: '*/30 * * * *' },
]

const ScheduledTasks: React.FC = () => {
  const [tasks, setTasks] = useState<ScheduledTask[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingTask, setEditingTask] = useState<ScheduledTask | null>(null)
  const [form] = Form.useForm()
  const { hermesPath } = useHermesStore()

  const loadTasks = async () => {
    setLoading(true)
    try {
      const result = await (window.electronAPI as any).getScheduledTasks()
      setTasks(result)
    } catch (error) {
      message.error('加载定时任务失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hermesPath) {
      loadTasks()
    }
  }, [hermesPath])

  const handleCreate = () => {
    setEditingTask(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (task: ScheduledTask) => {
    setEditingTask(task)
    form.setFieldsValue({
      ...task,
      schedulePreset: CRON_PRESETS.find(p => p.value === task.schedule)?.value,
      command: task.command || '',
      skills: task.skills || [],
      model: task.model || undefined,
    })
    setModalVisible(true)
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      const task: ScheduledTask = {
        id: editingTask?.id || Date.now().toString().slice(-12),
        name: values.name,
        description: values.description,
        type: values.type,
        schedule: values.schedulePreset || values.schedule,
        enabled: values.enabled ?? true,
        command: values.command,
        script: values.script,
        skills: values.skills || [],
        model: values.model || null,
        provider: values.provider || null,
        timeout: values.timeout,
        retry: values.retry,
        createdAt: editingTask?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        state: editingTask?.state || 'scheduled',
        nextRun: editingTask?.nextRun || null,
        lastRun: editingTask?.lastRun || null,
        lastStatus: editingTask?.lastStatus || null,
        lastError: editingTask?.lastError || null,
        repeat: editingTask?.repeat || { times: null, completed: 0 },
        deliver: editingTask?.deliver || 'local',
      }

      const result = await (window.electronAPI as any).saveScheduledTask(task)
      if (result.success) {
        message.success(editingTask ? '任务已更新' : '任务已创建')
        setModalVisible(false)
        loadTasks()
      } else {
        message.error(result.error || '保存失败')
      }
    } catch (error) {
      log.error('表单验证失败:', error)
    }
  }

  const handleDelete = async (taskId: string) => {
    try {
      const result = await (window.electronAPI as any).deleteScheduledTask(taskId)
      if (result.success) {
        message.success('任务已删除')
        loadTasks()
      } else {
        message.error(result.error || '删除失败')
      }
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleToggle = async (task: ScheduledTask) => {
    const updatedTask = { ...task, enabled: !task.enabled }
    const result = await (window.electronAPI as any).saveScheduledTask(updatedTask)
    if (result.success) {
      message.success(updatedTask.enabled ? '任务已启用' : '任务已暂停')
      loadTasks()
    }
  }

  const getTaskTypeTag = (type: string) => {
    const colors: Record<string, string> = {
      cron: 'blue',
      automation: 'green',
      workflow: 'purple',
    }
    const labels: Record<string, string> = {
      cron: 'Cron',
      automation: '自动化',
      workflow: '工作流',
    }
    return <Tag color={colors[type] || 'default'}>{labels[type] || type}</Tag>
  }

  const getStatusTag = (task: ScheduledTask) => {
    if (!task.enabled) {
      return <Tag color="default">已暂停</Tag>
    }
    // 优先使用 hermes cron 的 state 字段
    if (task.state === 'running' || task.status === 'running') {
      return <Tag color="processing">运行中</Tag>
    }
    if (task.state === 'paused') {
      return <Tag color="warning">已暂停</Tag>
    }
    if (task.lastStatus === 'error' || task.lastError || task.state === 'error' || task.status === 'error') {
      return <Tag color="error">错误</Tag>
    }
    if (task.state === 'scheduled') {
      return <Tag color="success">就绪</Tag>
    }
    if (task.status === 'idle') {
      return <Tag color="success">就绪</Tag>
    }
    return <Tag color="success">就绪</Tag>
  }

  const columns: ColumnsType<ScheduledTask> = [
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      render: (_, record) => (
        <Switch
          checked={record.enabled}
          onChange={() => handleToggle(record)}
          checkedChildren={<PlayCircleOutlined />}
          unCheckedChildren={<PauseCircleOutlined />}
        />
      ),
    },
    {
      title: '任务名称',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.description && (
            <Text type="secondary" className="text-xs">
              {record.description}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: getTaskTypeTag,
    },
    {
      title: '执行计划',
      dataIndex: 'schedule',
      key: 'schedule',
      width: 180,
      render: (schedule) => (
        <Space>
          <ClockCircleOutlined />
          <Text code>{schedule}</Text>
        </Space>
      ),
    },
    {
      title: '最近执行',
      dataIndex: 'lastRun',
      key: 'lastRun',
      width: 150,
      render: (lastRun) =>
        lastRun ? dayjs(lastRun).fromNow() : <Text type="secondary">从未执行</Text>,
    },
    {
      title: '下次执行',
      dataIndex: 'nextRun',
      key: 'nextRun',
      width: 150,
      render: (nextRun) =>
        nextRun ? dayjs(nextRun).fromNow() : <Text type="secondary">-</Text>,
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_, record) => getStatusTag(record),
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space>
          <Tooltip title="编辑">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title="确定删除此任务？"
            description="删除后可撤回"
            onConfirm={() => handleDelete(record.id)}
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

  return (
    <div className="space-y-4">
      {/* 页面说明 */}
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: '定时任务说明',
            children: (
              <PageInfo
                title="定时任务管理"
                description="定时任务用于自动化执行 Hermes Agent 的特定操作。从 Hermes 安装目录的 cron/jobs.json 读取任务配置，支持三种类型：Cron 任务（基于标准 cron 表达式）、自动化任务（基于 Hermes Automations 配置）、工作流任务（基于 Hermes Workflows 配置）。可以设置执行计划、关联技能、指定模型等参数。"
                location="~/.hermes/cron/jobs.json"
                operations={[
                  '创建任务：点击"创建任务"按钮新建定时任务',
                  '编辑任务：点击编辑图标修改任务配置',
                  '启用/禁用：通过开关控制任务的执行状态',
                  '删除任务：点击删除图标移除任务',
                  '刷新列表：点击"刷新"按钮重新加载任务列表',
                ]}
                tips={[
                  'Cron 表达式格式：分 时 日 月 周（如 0 0 * * * 表示每天凌晨）',
                  '任务执行记录可在操作日志中查看',
                  '支持预设的常用执行计划，如每小时、每天、每周等',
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
            <ClockCircleOutlined />
            <span>定时任务管理</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadTasks} loading={loading}>
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              创建任务
            </Button>
          </Space>
        }
      >

        <Table
          columns={columns}
          dataSource={tasks}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无定时任务">
                <Button type="primary" onClick={handleCreate}>
                  创建第一个任务
                </Button>
              </Empty>
            ),
          }}
        />
      </Card>

      <Modal
        title={editingTask ? '编辑定时任务' : '创建定时任务'}
        open={modalVisible}
        onOk={handleSave}
        onCancel={() => setModalVisible(false)}
        width={600}
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            enabled: true,
            type: 'cron',
            timeout: 3600,
            retry: 0,
          }}
        >
          <Form.Item
            name="name"
            label="任务名称"
            rules={[{ required: true, message: '请输入任务名称' }]}
          >
            <Input placeholder="请输入任务名称" />
          </Form.Item>

          <Form.Item name="description" label="任务描述">
            <Input.TextArea placeholder="请输入任务描述（可选）" rows={2} />
          </Form.Item>

          <Form.Item name="type" label="任务类型" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="cron">Cron 任务</Select.Option>
              <Select.Option value="automation">自动化任务</Select.Option>
              <Select.Option value="workflow">工作流任务</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item noStyle shouldUpdate={(prev, curr) => prev.type !== curr.type}>
            {({ getFieldValue }) =>
              getFieldValue('type') === 'cron' && (
                <>
                  <Form.Item name="schedulePreset" label="快速选择">
                    <Select placeholder="选择一个预设或自定义" allowClear>
                      {CRON_PRESETS.map((preset) => (
                        <Select.Option key={preset.value} value={preset.value}>
                          {preset.label} ({preset.value})
                        </Select.Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="schedule"
                    label="Cron 表达式"
                    rules={[
                      { required: true, message: '请输入 cron 表达式' },
                      {
                        pattern: /^[\d\*\/\-\,\s]+$/,
                        message: '请输入有效的 cron 表达式',
                      },
                    ]}
                  >
                    <Input placeholder="* * * * * (分 时 日 月 周)" />
                  </Form.Item>

                  <Form.Item name="command" label="执行提示词 (Prompt)">
                    <Input.TextArea placeholder="任务执行的提示词内容，hermes 将以此作为任务指令" rows={4} />
                  </Form.Item>

                  <Form.Item name="skills" label="关联技能">
                    <Select mode="tags" placeholder="输入技能名称（可多选）" />
                  </Form.Item>

                  <Form.Item name="model" label="指定模型">
                    <Input placeholder="留空使用默认模型" />
                  </Form.Item>
                </>
              )
            }
          </Form.Item>

          <Form.Item noStyle shouldUpdate={(prev, curr) => prev.type !== curr.type}>
            {({ getFieldValue }) =>
              (getFieldValue('type') === 'automation' ||
                getFieldValue('type') === 'workflow') && (
                <Form.Item name="script" label="脚本路径">
                  <Input placeholder="自动化/工作流脚本路径" />
                </Form.Item>
              )
            }
          </Form.Item>

          <Space>
            <Form.Item name="timeout" label="超时时间（秒）">
              <Input type="number" min={0} placeholder="3600" style={{ width: 150 }} />
            </Form.Item>

            <Form.Item name="retry" label="重试次数">
              <Input type="number" min={0} max={10} placeholder="0" style={{ width: 100 }} />
            </Form.Item>
          </Space>

          <Form.Item name="enabled" label="启用状态" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="暂停" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default ScheduledTasks
