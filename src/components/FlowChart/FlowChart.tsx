import { useCallback, useState } from 'react'
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  Node,
  Connection,
  BackgroundVariant,
  Panel,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Card, Tag, Space, Typography, Button, Modal, Input, Select, message } from 'antd'
import { PlusOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons'

const { Text } = Typography

interface FlowNode {
  id: string
  type?: 'input' | 'output' | 'default'
  data: {
    label: string
    description?: string
    nodeType?: 'start' | 'end' | 'process' | 'decision'
  }
  position: { x: number; y: number }
}

interface FlowEdge {
  id: string
  source: string
  target: string
  label?: string
  animated?: boolean
}

interface FlowChartProps {
  initialNodes?: FlowNode[]
  initialEdges?: FlowEdge[]
  onSave?: (nodes: FlowNode[], edges: FlowEdge[]) => void
}

const defaultNodes: FlowNode[] = [
  {
    id: '1',
    type: 'input',
    data: { label: '开始', nodeType: 'start' },
    position: { x: 250, y: 0 },
  },
  {
    id: '2',
    data: { label: '处理步骤', nodeType: 'process' },
    position: { x: 250, y: 100 },
  },
  {
    id: '3',
    data: { label: '判断条件', nodeType: 'decision' },
    position: { x: 250, y: 200 },
  },
  {
    id: '4',
    type: 'output',
    data: { label: '结束', nodeType: 'end' },
    position: { x: 250, y: 350 },
  },
]

const defaultEdges: FlowEdge[] = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e2-3', source: '2', target: '3' },
  { id: 'e3-4', source: '3', target: '4', label: '是' },
]

// 自定义节点组件
function FlowNodeComponent({ data, type }: { data: FlowNode['data']; type?: string }) {
  const getNodeStyle = () => {
    const baseStyle = {
      padding: '10px 20px',
      borderRadius: 8,
      border: '2px solid',
      minWidth: 120,
      textAlign: 'center' as const,
    }

    switch (data.nodeType) {
      case 'start':
        return { ...baseStyle, background: '#22c55e', borderColor: '#16a34a', color: '#fff' }
      case 'end':
        return { ...baseStyle, background: '#ef4444', borderColor: '#dc2626', color: '#fff' }
      case 'decision':
        return { ...baseStyle, background: '#f59e0b', borderColor: '#d97706', color: '#fff', borderRadius: 4, transform: 'rotate(0deg)' }
      default:
        return { ...baseStyle, background: '#3b82f6', borderColor: '#2563eb', color: '#fff' }
    }
  }

  return (
    <div style={getNodeStyle()}>
      {type === 'input' && <Handle type="target" position={Position.Top} />}
      <div style={{ fontWeight: 'bold' }}>{data.label}</div>
      {data.description && (
        <div style={{ fontSize: 12, marginTop: 4, opacity: 0.9 }}>{data.description}</div>
      )}
      {type === 'output' && <Handle type="source" position={Position.Bottom} />}
      {!type && (
        <>
          <Handle type="target" position={Position.Top} />
          <Handle type="source" position={Position.Bottom} />
        </>
      )}
    </div>
  )
}

const nodeTypes = {
  flowNode: FlowNodeComponent,
}

export default function FlowChart({ initialNodes, initialEdges, onSave }: FlowChartProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(
    initialNodes?.length ? initialNodes : defaultNodes
  )
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowEdge>(
    initialEdges?.length ? initialEdges : defaultEdges
  )
  const [selectedNode, setSelectedNode] = useState<FlowNode | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editForm, setEditForm] = useState({ label: '', description: '', nodeType: 'process' })

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  )

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node<FlowNode['data']>) => {
    setSelectedNode(node as FlowNode)
    setEditForm({
      label: node.data.label,
      description: node.data.description || '',
      nodeType: node.data.nodeType || 'process',
    })
    setShowEditModal(true)
  }, [])

  const handleSaveNode = () => {
    if (!selectedNode) return

    setNodes((nds) =>
      nds.map((node) =>
        node.id === selectedNode.id
          ? {
              ...node,
              data: {
                ...node.data,
                label: editForm.label,
                description: editForm.description,
                nodeType: editForm.nodeType as FlowNode['data']['nodeType'],
              },
            }
          : node
      )
    )
    setShowEditModal(false)
    message.success('节点已更新')
  }

  const handleDeleteNode = () => {
    if (!selectedNode) return

    setNodes((nds) => nds.filter((node) => node.id !== selectedNode.id))
    setEdges((eds) =>
      eds.filter((edge) => edge.source !== selectedNode.id && edge.target !== selectedNode.id)
    )
    setShowEditModal(false)
    setSelectedNode(null)
    message.success('节点已删除')
  }

  const handleAddNode = () => {
    const newId = String(Date.now())
    const newNode: FlowNode = {
      id: newId,
      data: { label: '新节点', nodeType: 'process' },
      position: { x: Math.random() * 400 + 50, y: Math.random() * 300 + 50 },
    }
    setNodes((nds) => [...nds, newNode])
    message.success('已添加新节点')
  }

  const handleSave = () => {
    if (onSave) {
      onSave(nodes, edges)
    }
    message.success('流程图已保存')
  }

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }, [])

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()

      const type = event.dataTransfer.getData('application/reactflow')
      if (!type) return

      const position = {
        x: event.clientX - 200,
        y: event.clientY - 50,
      }

      const newNode: FlowNode = {
        id: String(Date.now()),
        data: { label: '新节点', nodeType: type as FlowNode['data']['nodeType'] },
        position,
      }

      setNodes((nds) => [...nds, newNode])
    },
    [setNodes]
  )

  return (
    <Card
      variant="borderless"
      title="流程图编辑器"
      extra={
        <Space>
          <Button icon={<PlusOutlined />} onClick={handleAddNode}>
            添加节点
          </Button>
          {onSave && (
            <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
              保存
            </Button>
          )}
        </Space>
      }
    >
      <div
        style={{
          height: 500,
          background: '#1e1e1e',
          borderRadius: 8,
          overflow: 'hidden',
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges.map((e) => ({
            ...e,
            animated: e.animated || false,
            style: { stroke: '#38bdf8', strokeWidth: 2 },
            labelStyle: { fill: '#a1a1aa', fontSize: 12 },
            labelBgStyle: { fill: '#2d2d2d', fillOpacity: 0.9 },
            labelBgPadding: [4, 8] as [number, number],
            labelBgBorderRadius: 4,
          }))}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onDragOver={onDragOver}
          onDrop={onDrop}
          nodeTypes={nodeTypes}
          fitView
          attributionPosition="bottom-left"
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#404040" />
          <Controls style={{ background: '#2d2d2d', border: 'none' }} />
          <MiniMap
            style={{ background: '#2d2d2d', border: 'none' }}
            nodeColor={(node) => {
              switch (node.data?.nodeType) {
                case 'start':
                  return '#22c55e'
                case 'end':
                  return '#ef4444'
                case 'decision':
                  return '#f59e0b'
                default:
                  return '#3b82f6'
              }
            }}
          />
          <Panel position="top-left">
            <Space direction="vertical" size="small">
              <div style={{ color: '#a1a1aa', fontSize: 12 }}>
                <Tag color="green">开始</Tag> 
                <Tag color="blue">处理</Tag> 
                <Tag color="orange">判断</Tag> 
                <Tag color="red">结束</Tag>
              </div>
              <Text type="secondary" style={{ fontSize: 11 }}>
                点击节点编辑 · 拖拽连接节点
              </Text>
            </Space>
          </Panel>
        </ReactFlow>
      </div>

      <Modal
        title="编辑节点"
        open={showEditModal}
        onCancel={() => setShowEditModal(false)}
        onOk={handleSaveNode}
        footer={[
          <Button key="delete" danger icon={<DeleteOutlined />} onClick={handleDeleteNode}>
            删除
          </Button>,
          <Button key="cancel" onClick={() => setShowEditModal(false)}>
            取消
          </Button>,
          <Button key="save" type="primary" onClick={handleSaveNode}>
            保存
          </Button>,
        ]}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <Text type="secondary" style={{ marginBottom: 8, display: 'block' }}>
              节点类型
            </Text>
            <Select
              value={editForm.nodeType}
              onChange={(value) => setEditForm({ ...editForm, nodeType: value })}
              style={{ width: '100%' }}
            >
              <Select.Option value="start">开始</Select.Option>
              <Select.Option value="process">处理</Select.Option>
              <Select.Option value="decision">判断</Select.Option>
              <Select.Option value="end">结束</Select.Option>
            </Select>
          </div>
          <div>
            <Text type="secondary" style={{ marginBottom: 8, display: 'block' }}>
              节点名称
            </Text>
            <Input
              value={editForm.label}
              onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
              placeholder="输入节点名称"
            />
          </div>
          <div>
            <Text type="secondary" style={{ marginBottom: 8, display: 'block' }}>
              描述（可选）
            </Text>
            <Input.TextArea
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              placeholder="输入节点描述"
              rows={3}
            />
          </div>
        </Space>
      </Modal>
    </Card>
  )
}
