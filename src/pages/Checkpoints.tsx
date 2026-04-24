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
  Descriptions,
  Divider,
  Collapse,
  List,
} from 'antd'
import {
  DeleteOutlined,
  ReloadOutlined,
  EyeOutlined,
  UndoOutlined,
  SaveOutlined,
  FolderOpenOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { useHermesStore } from '../stores/hermesStore'
import type { Checkpoint } from '../types'
import PageInfo from '../components/Layout/PageInfo'
import { createLogger } from '../utils/logger'

const log = createLogger('Checkpoints')

dayjs.extend(relativeTime)

const { Text } = Typography

const statusMap: Record<string, { color: string; label: string }> = {
  active: { color: 'success', label: '活跃' },
  restored: { color: 'blue', label: '已恢复' },
  corrupted: { color: 'error', label: '损坏' },
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const Checkpoints: React.FC = () => {
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([])
  const [loading, setLoading] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<Checkpoint | null>(null)
  const [detailData, setDetailData] = useState<{
    files: Array<{ name: string; path: string; relativePath: string; size: number; modifiedAt: string }>
    meta: Record<string, unknown>
    snapshot: Record<string, unknown> | null
  } | null>(null)
  const { hermesPath } = useHermesStore()

  const loadCheckpoints = async () => {
    if (!window.electronAPI) {
      message.error('请使用 Electron 模式运行应用（npm run dev:electron）')
      return
    }
    setLoading(true)
    try {
      const result = await (window.electronAPI as any).getCheckpoints()
      setCheckpoints(Array.isArray(result) ? result : [])
    } catch (error) {
      log.error('Failed to load checkpoints:', error)
      message.error(`加载检查点失败: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hermesPath) {
      loadCheckpoints()
    }
  }, [hermesPath])

  const handleView = async (checkpoint: Checkpoint) => {
    setSelectedCheckpoint(checkpoint)
    setDetailVisible(true)
    try {
      const result = await (window.electronAPI as any).getCheckpointDetail(checkpoint.id)
      if (result.success) {
        setDetailData({ files: result.files || [], meta: result.meta || {}, snapshot: result.snapshot || null })
      } else {
        setDetailData(null)
        message.error(result.error || '获取详情失败')
      }
    } catch (error) {
      setDetailData(null)
    }
  }

  const handleDelete = async (checkpointId: string) => {
    try {
      const result = await (window.electronAPI as any).deleteCheckpoint(checkpointId)
      if (result.success) {
        message.success('检查点已删除')
        loadCheckpoints()
      } else {
        message.error(result.error || '删除失败')
      }
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleRestore = async (checkpointId: string) => {
    try {
      const result = await (window.electronAPI as any).restoreCheckpoint(checkpointId)
      if (result.success) {
        message.success('检查点已恢复')
        loadCheckpoints()
      } else {
        message.error(result.error || '恢复失败')
      }
    } catch (error) {
      message.error('恢复失败')
    }
  }

  const handleOpenInEditor = async (filePath: string) => {
    if (!window.electronAPI) {
      message.error('请使用 Electron 模式运行应用以使用此功能')
      return
    }
    try {
      await (window.electronAPI as any).openInEditor(filePath)
    } catch (error) {
      message.error('打开编辑器失败')
    }
  }

  const columns: ColumnsType<Checkpoint> = [
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: string) => {
        const info = statusMap[status] || { color: 'default', label: status }
        return <Tag color={info.color}>{info.label}</Tag>
      },
    },
    {
      title: '检查点名称',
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
      title: '关联会话',
      key: 'session',
      width: 180,
      render: (_, record) =>
        record.sessionName ? (
          <Text>{record.sessionName}</Text>
        ) : record.sessionId ? (
          <Text code className="text-xs">{record.sessionId}</Text>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: '大小',
      dataIndex: 'size',
      key: 'size',
      width: 100,
      sorter: (a, b) => a.size - b.size,
      render: (size: number) => formatFileSize(size),
    },
    {
      title: '文件数',
      dataIndex: 'fileCount',
      key: 'fileCount',
      width: 80,
      render: (count) => count ?? '-',
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      sorter: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      render: (date) => (date ? dayjs(date).format('YYYY-MM-DD HH:mm') : '-'),
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Tooltip title="查看详情">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => handleView(record)}
            />
          </Tooltip>
          {record.status === 'active' && (
            <Tooltip title="恢复此检查点">
              <Popconfirm
                title="确定恢复此检查点？"
                description="恢复后检查点状态将变为已恢复"
                onConfirm={() => handleRestore(record.id)}
                okText="确定"
                cancelText="取消"
              >
                <Button type="text" icon={<UndoOutlined />} style={{ color: '#1677ff' }} />
              </Popconfirm>
            </Tooltip>
          )}
          <Tooltip title="在编辑器中打开">
            <Button
              type="text"
              icon={<FolderOpenOutlined />}
              onClick={() => handleOpenInEditor(record.path)}
            />
          </Tooltip>
          <Popconfirm
            title="确定删除此检查点？"
            description="删除后不可恢复"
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
      <Collapse
        defaultActiveKey={[]}
        items={[
          {
            key: 'info',
            label: '检查点管理说明',
            children: (
              <PageInfo
                title="检查点管理"
                description="检查点是 Hermes Agent 在执行任务时自动或手动创建的工作状态快照。每个检查点保存了当时的文件状态、配置和环境信息，可用于回滚到之前的状态。检查点功能需要在配置中启用（checkpoints.enabled: true）。"
                location="~/.hermes/checkpoints/ (每个检查点一个目录)"
                operations={[
                  '查看详情：点击眼睛图标查看检查点的完整信息和文件列表',
                  '恢复检查点：点击恢复图标将状态回滚到该检查点',
                  '在编辑器中打开：点击文件夹图标在系统编辑器中查看检查点目录',
                  '删除检查点：点击删除图标永久删除检查点（不可恢复）',
                ]}
                tips={[
                  '检查点按创建时间倒序排列，最新的在最前面',
                  '恢复检查点会将状态标记为"已恢复"但不会删除其他检查点',
                  '损坏的检查点可能是因为文件不完整或格式错误',
                  '可以在配置管理中启用/禁用检查点功能并设置最大快照数',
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
            <SaveOutlined />
            <span>检查点管理</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadCheckpoints} loading={loading}>
              刷新
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={checkpoints}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: (
              <Empty
                image={<SaveOutlined style={{ fontSize: 48, color: '#ccc' }} />}
                description="暂无检查点"
              >
                <Text type="secondary">
                  检查点在 Agent 执行任务时自动创建，请确保配置中已启用检查点功能
                </Text>
              </Empty>
            ),
          }}
        />
      </Card>

      {/* 详情 Modal */}
      <Modal
        title="检查点详情"
        open={detailVisible}
        onCancel={() => {
          setDetailVisible(false)
          setSelectedCheckpoint(null)
          setDetailData(null)
        }}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>,
          selectedCheckpoint && (
            <Button
              key="open"
              icon={<FolderOpenOutlined />}
              onClick={() => handleOpenInEditor(selectedCheckpoint.path)}
            >
              在编辑器中打开
            </Button>
          ),
        ]}
        width={700}
      >
        {selectedCheckpoint && (
          <>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="名称">{selectedCheckpoint.name}</Descriptions.Item>
              <Descriptions.Item label="ID">{selectedCheckpoint.id}</Descriptions.Item>
              <Descriptions.Item label="描述">
                {selectedCheckpoint.description || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="状态">
                {(() => {
                  const info = statusMap[selectedCheckpoint.status] || { color: 'default', label: selectedCheckpoint.status }
                  return <Tag color={info.color}>{info.label}</Tag>
                })()}
              </Descriptions.Item>
              <Descriptions.Item label="关联会话">
                {selectedCheckpoint.sessionName || selectedCheckpoint.sessionId || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="路径">
                <Text code className="text-xs">{selectedCheckpoint.path}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="大小">
                {formatFileSize(selectedCheckpoint.size)}
              </Descriptions.Item>
              <Descriptions.Item label="文件数">
                {selectedCheckpoint.fileCount ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="创建时间">
                {selectedCheckpoint.createdAt ? dayjs(selectedCheckpoint.createdAt).format('YYYY-MM-DD HH:mm:ss') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="更新时间">
                {selectedCheckpoint.updatedAt ? dayjs(selectedCheckpoint.updatedAt).format('YYYY-MM-DD HH:mm:ss') : '-'}
              </Descriptions.Item>
            </Descriptions>

            {/* 快照信息 */}
            {detailData?.snapshot && (
              <>
                <Divider orientation="left">快照信息</Divider>
                <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
                  <pre style={{ margin: 0, fontSize: 12, color: '#d4d4d4', overflow: 'auto', maxHeight: 200 }}>
                    {JSON.stringify(detailData.snapshot, null, 2)}
                  </pre>
                </Card>
              </>
            )}

            {/* 元数据 */}
            {detailData?.meta && Object.keys(detailData.meta).length > 0 && (
              <>
                <Divider orientation="left">元数据</Divider>
                <Card size="small" variant="borderless" style={{ background: '#1a1a1a' }}>
                  <pre style={{ margin: 0, fontSize: 12, color: '#d4d4d4', overflow: 'auto', maxHeight: 150 }}>
                    {JSON.stringify(detailData.meta, null, 2)}
                  </pre>
                </Card>
              </>
            )}

            {/* 文件列表 */}
            {detailData?.files && detailData.files.length > 0 && (
              <>
                <Divider orientation="left">文件列表 ({detailData.files.length})</Divider>
                <List
                  size="small"
                  dataSource={detailData.files}
                  style={{ maxHeight: 300, overflow: 'auto' }}
                  renderItem={(file) => (
                    <List.Item
                      style={{ padding: '4px 8px' }}
                      actions={[
                        <Text type="secondary" className="text-xs" key="size">
                          {formatFileSize(file.size)}
                        </Text>,
                        <Button
                          key="open"
                          type="text"
                          size="small"
                          icon={<FolderOpenOutlined />}
                          onClick={() => handleOpenInEditor(file.path)}
                        />,
                      ]}
                    >
                      <Text className="text-xs" code>{file.relativePath}</Text>
                    </List.Item>
                  )}
                />
              </>
            )}
          </>
        )}
      </Modal>
    </div>
  )
}

export default Checkpoints
