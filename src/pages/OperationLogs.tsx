import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Popconfirm,
  message,
  Tooltip,
  Typography,
  Empty,
  Select,
  DatePicker,
  Input,
  Descriptions,
  Collapse,
  Statistic,
  Alert,
} from 'antd'
import {
  ReloadOutlined,
  UndoOutlined,
  DeleteOutlined,
  HistoryOutlined,
  FilterOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  PlusOutlined,
  MinusOutlined,
  ClearOutlined,
  ExportOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import type { OperationLog, OperationLogFilters } from '../types'
import PageInfo from '../components/Layout/PageInfo'

dayjs.extend(relativeTime)

const { Text } = Typography
const { RangePicker } = DatePicker
const { Panel } = Collapse

const OperationLogs: React.FC = () => {
  const [logs, setLogs] = useState<OperationLog[]>([])
  const [loading, setLoading] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [selectedLog, setSelectedLog] = useState<OperationLog | null>(null)
  const [filters, setFilters] = useState<OperationLogFilters>({
    limit: 100,
  })
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    creates: 0,
    updates: 0,
    deletes: 0,
  })

  const loadLogs = async () => {
    setLoading(true)
    try {
      const result = await (window.electronAPI as any).getOperationLogs(filters)
      setLogs(result)
      calculateStats(result)
    } catch (error) {
      message.error('加载操作日志失败')
    } finally {
      setLoading(false)
    }
  }

  const calculateStats = (logList: OperationLog[]) => {
    const today = dayjs().startOf('day')
    setStats({
      total: logList.length,
      today: logList.filter(l => dayjs(l.timestamp).isAfter(today)).length,
      creates: logList.filter(l => l.actionType === 'create').length,
      updates: logList.filter(l => l.actionType === 'update').length,
      deletes: logList.filter(l => l.actionType === 'delete').length,
    })
  }

  useEffect(() => {
    loadLogs()
  }, [filters])

  const handleView = (log: OperationLog) => {
    setSelectedLog(log)
    setDetailVisible(true)
  }

  const handleRollback = async (log: OperationLog) => {
    try {
      // 根据日志类型执行回滚
      let rollbackResult = { success: false, message: '' }

      switch (log.targetType) {
        case 'config':
          if (log.beforeValue) {
            // 回滚配置文件
            const hermesPath = await (window.electronAPI as any).detectHermesPath()
            if (hermesPath) {
              const result = await (window.electronAPI as any).writeFile(
                `${hermesPath}/config.yaml`,
                log.beforeValue as string
              )
              rollbackResult = result
                ? { success: true, message: '配置文件已回滚' }
                : { success: false, message: result.error || '回滚失败' }
            }
          }
          break

        case 'env':
          if (log.targetId) {
            // 回滚环境变量
            if (log.beforeValue) {
              await (window.electronAPI as any).writeFile(
                `${log.targetId}`,
                log.beforeValue as string
              )
            }
            rollbackResult = { success: true, message: '环境变量已回滚' }
          }
          break

        case 'memory':
          if (log.beforeValue !== null) {
            // 回滚记忆文件
            await (window.electronAPI as any).saveMemory({
              id: log.targetId || '',
              name: log.targetName || '',
              content: log.beforeValue as string,
              type: 'MEMORY',
            })
            rollbackResult = { success: true, message: '记忆内容已回滚' }
          } else {
            rollbackResult = { success: false, message: '无法回滚：原内容为空' }
          }
          break

        case 'agent':
          if (log.beforeValue) {
            // 回滚 Agent
            await (window.electronAPI as any).saveAgent(log.beforeValue as any)
            rollbackResult = { success: true, message: 'Agent 已回滚' }
          } else {
            rollbackResult = { success: false, message: '无法回滚：Agent 不存在' }
          }
          break

        case 'scheduled_task':
          if (log.beforeValue) {
            // 回滚定时任务
            await (window.electronAPI as any).saveScheduledTask(log.beforeValue as any)
            rollbackResult = { success: true, message: '定时任务已回滚' }
          } else {
            rollbackResult = { success: false, message: '无法回滚：任务不存在' }
          }
          break

        default:
          rollbackResult = { success: false, message: '不支持回滚此类型' }
      }

      if (rollbackResult.success) {
        message.success(rollbackResult.message)
        // 标记日志为已回滚
        setLogs(logs.map(l =>
          l.id === log.id ? { ...l, rollbackAvailable: false } : l
        ))
      } else {
        message.error(rollbackResult.message)
      }
    } catch (error) {
      message.error('回滚失败')
    }
  }

  const handleDelete = async (logId: string) => {
    try {
      const result = await (window.electronAPI as any).deleteOperationLog(logId)
      if (result) {
        message.success('日志已删除')
        loadLogs()
      }
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleClearOld = async () => {
    try {
      const result = await (window.electronAPI as any).clearOldLogs(30)
      if (result) {
        message.success('已清理30天前的旧日志')
        loadLogs()
      }
    } catch (error) {
      message.error('清理失败')
    }
  }

  const handleExport = () => {
    const data = JSON.stringify(logs, null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `operation-logs-${dayjs().format('YYYY-MM-DD')}.json`
    a.click()
    URL.revokeObjectURL(url)
    message.success('日志已导出')
  }

  const getActionTag = (type: string) => {
    switch (type) {
      case 'create':
        return <Tag color="success">创建</Tag>
      case 'update':
        return <Tag color="processing">更新</Tag>
      case 'delete':
        return <Tag color="error">删除</Tag>
      default:
        return <Tag>未知</Tag>
    }
  }

  const getTargetTypeTag = (type: string) => {
    const colors: Record<string, string> = {
      config: 'blue',
      env: 'cyan',
      session: 'purple',
      memory: 'green',
      agent: 'orange',
      scheduled_task: 'gold',
      skill: 'magenta',
      other: 'default',
    }
    const labels: Record<string, string> = {
      config: '配置',
      env: '环境变量',
      session: '会话',
      memory: '记忆',
      agent: 'Agent',
      scheduled_task: '定时任务',
      skill: '技能',
      other: '其他',
    }
    return <Tag color={colors[type] || 'default'}>{labels[type] || type}</Tag>
  }

  const getStatusTag = (status: string) => {
    return status === 'success' ? (
      <Tag color="success" icon={<CheckCircleOutlined />}>
        成功
      </Tag>
    ) : (
      <Tag color="error" icon={<CloseCircleOutlined />}>
        失败
      </Tag>
    )
  }

  const columns: ColumnsType<OperationLog> = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (time) => (
        <Tooltip title={dayjs(time).format('YYYY-MM-DD HH:mm:ss')}>
          <Text type="secondary">{dayjs(time).fromNow()}</Text>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      dataIndex: 'actionType',
      key: 'actionType',
      width: 100,
      render: (type) => getActionTag(type),
    },
    {
      title: '对象类型',
      dataIndex: 'targetType',
      key: 'targetType',
      width: 120,
      render: (type) => getTargetTypeTag(type),
    },
    {
      title: '对象名称',
      dataIndex: 'targetName',
      key: 'targetName',
      render: (name, record) => (
        <Space direction="vertical" size={0}>
          <Text>{name || '-'}</Text>
          {record.targetId && (
            <Text type="secondary" className="text-xs">
              ID: {record.targetId}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: getStatusTag,
    },
    {
      title: '描述',
      dataIndex: 'details',
      key: 'details',
      ellipsis: true,
      render: (details) => details || '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space>
          <Tooltip title="查看详情">
            <Button
              type="text"
              icon={<FileTextOutlined />}
              onClick={() => handleView(record)}
            />
          </Tooltip>
          {record.rollbackAvailable && record.actionType !== 'create' && (
            <Tooltip title="回滚">
              <Popconfirm
                title="确定回滚此操作？"
                description="将恢复到操作前的状态"
                onConfirm={() => handleRollback(record)}
                okText="确定回滚"
                cancelText="取消"
              >
                <Button type="text" icon={<UndoOutlined />} />
              </Popconfirm>
            </Tooltip>
          )}
          <Tooltip title="删除">
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(record.id)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <PageInfo
        title="操作日志"
        description="记录 Hermes 的所有操作历史，包括配置变更、会话管理、记忆操作等。支持筛选、导出和清理。"
        location="~/.hermes/state.db (operation_logs 表)"
        operations={[
          '查看操作日志列表（时间、类型、目标、状态）',
          '按操作类型、目标类型、状态、时间范围筛选',
          '查看操作详情（变更前后对比）',
          '撤销部分操作（如配置回滚）',
          '删除单条日志记录',
          '清理 30 天前的旧日志',
          '导出日志为 JSON 文件'
        ]}
        tips={[
          '操作日志按时间倒序排列，最新的在最前面',
          '撤销功能仅支持部分可逆操作',
          '建议定期清理旧日志以节省存储空间',
          '导出的 JSON 文件可用于审计或备份'
        ]}
      />

      <Card
        title={
          <Space>
            <HistoryOutlined />
            <span>操作日志</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ExportOutlined />} onClick={handleExport}>
              导出
            </Button>
            <Button icon={<ClearOutlined />} onClick={handleClearOld}>
              清理旧日志
            </Button>
            <Button icon={<ReloadOutlined />} onClick={loadLogs} loading={loading}>
              刷新
            </Button>
          </Space>
        }
      >
        {/* 统计卡片 */}
        <div className="grid grid-cols-5 gap-4 mb-4">
          <Statistic title="总操作数" value={stats.total} prefix={<HistoryOutlined />} />
          <Statistic title="今日操作" value={stats.today} prefix={<FileTextOutlined />} />
          <Statistic
            title="创建操作"
            value={stats.creates}
            prefix={<PlusOutlined className="text-green-500" />}
            valueStyle={{ color: '#52c41a' }}
          />
          <Statistic
            title="更新操作"
            value={stats.updates}
            prefix={<EditOutlined className="text-blue-500" />}
            valueStyle={{ color: '#1890ff' }}
          />
          <Statistic
            title="删除操作"
            value={stats.deletes}
            prefix={<MinusOutlined className="text-red-500" />}
            valueStyle={{ color: '#ff4d4f' }}
          />
        </div>

        {/* 筛选器 */}
        <Collapse ghost className="mb-4">
          <Panel
            header={
              <Space>
                <FilterOutlined />
                <span>筛选条件</span>
              </Space>
            }
            key="filters"
          >
            <Space wrap>
              <Select
                placeholder="操作类型"
                allowClear
                style={{ width: 120 }}
                onChange={(value) =>
                  setFilters({ ...filters, actionType: value })
                }
              >
                <Select.Option value="create">创建</Select.Option>
                <Select.Option value="update">更新</Select.Option>
                <Select.Option value="delete">删除</Select.Option>
              </Select>

              <Select
                placeholder="对象类型"
                allowClear
                style={{ width: 120 }}
                onChange={(value) =>
                  setFilters({ ...filters, targetType: value })
                }
              >
                <Select.Option value="config">配置</Select.Option>
                <Select.Option value="env">环境变量</Select.Option>
                <Select.Option value="memory">记忆</Select.Option>
                <Select.Option value="agent">Agent</Select.Option>
                <Select.Option value="scheduled_task">定时任务</Select.Option>
                <Select.Option value="session">会话</Select.Option>
                <Select.Option value="skill">技能</Select.Option>
              </Select>

              <RangePicker
                onChange={(dates) => {
                  if (dates && dates[0] && dates[1]) {
                    setFilters({
                      ...filters,
                      startDate: dates[0].toISOString(),
                      endDate: dates[1].toISOString(),
                    })
                  } else {
                    setFilters({
                      ...filters,
                      startDate: undefined,
                      endDate: undefined,
                    })
                  }
                }}
              />

              <Input
                placeholder="搜索关键字"
                allowClear
                style={{ width: 200 }}
              />
            </Space>
          </Panel>
        </Collapse>

        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 15 }}
          locale={{
            emptyText: (
              <Empty description="暂无操作日志">
                <Text type="secondary">在 Web 页面进行的操作会自动记录到这里</Text>
              </Empty>
            ),
          }}
        />
      </Card>

      {/* 详情 Modal */}
      <Modal
        title="操作详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        width={700}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>,
          selectedLog?.rollbackAvailable &&
            selectedLog.actionType !== 'create' && (
              <Popconfirm
                key="rollback"
                title="确定回滚此操作？"
                description="将恢复到操作前的状态"
                onConfirm={() => {
                  if (selectedLog) handleRollback(selectedLog)
                  setDetailVisible(false)
                }}
                okText="确定回滚"
                cancelText="取消"
              >
                <Button type="primary" danger icon={<UndoOutlined />}>
                  回滚此操作
                </Button>
              </Popconfirm>
            ),
        ]}
      >
        {selectedLog && (
          <div className="space-y-4">
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="操作时间" span={2}>
                {dayjs(selectedLog.timestamp).format('YYYY-MM-DD HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="操作者">
                {selectedLog.user}
              </Descriptions.Item>
              <Descriptions.Item label="状态">
                {getStatusTag(selectedLog.status)}
              </Descriptions.Item>
              <Descriptions.Item label="操作类型">
                {getActionTag(selectedLog.actionType)}
              </Descriptions.Item>
              <Descriptions.Item label="对象类型">
                {getTargetTypeTag(selectedLog.targetType)}
              </Descriptions.Item>
              <Descriptions.Item label="对象名称" span={2}>
                {selectedLog.targetName || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="对象ID" span={2}>
                {selectedLog.targetId || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="描述" span={2}>
                {selectedLog.details || '-'}
              </Descriptions.Item>
            </Descriptions>

            {selectedLog.beforeValue !== null && (
              <div>
                <Text strong className="mb-2 block">
                  操作前的值：
                </Text>
                <div className="bg-gray-100 p-3 rounded-lg">
                  <pre className="text-sm overflow-auto max-h-40">
                    {typeof selectedLog.beforeValue === 'string'
                      ? selectedLog.beforeValue
                      : JSON.stringify(selectedLog.beforeValue, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            {selectedLog.afterValue !== null && (
              <div>
                <Text strong className="mb-2 block">
                  操作后的值：
                </Text>
                <div className="bg-gray-100 p-3 rounded-lg">
                  <pre className="text-sm overflow-auto max-h-40">
                    {typeof selectedLog.afterValue === 'string'
                      ? selectedLog.afterValue
                      : JSON.stringify(selectedLog.afterValue, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            {selectedLog.rollbackAvailable && selectedLog.actionType !== 'create' && (
              <Alert
                message="此操作可以回滚"
                description="点击「回滚此操作」可以恢复到操作前的状态"
                type="info"
                showIcon
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default OperationLogs
