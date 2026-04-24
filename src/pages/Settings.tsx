import { useState } from 'react'
import { Card, Typography, Form, Input, Button, Space, message, Tag } from 'antd'
import { FolderOpenOutlined, CheckCircleOutlined } from '@ant-design/icons'
import { useHermesStore } from '../stores/hermesStore'
import PageInfo from '../components/Layout/PageInfo'

const { Text } = Typography

export default function SettingsPage() {
  const [form] = Form.useForm()
  const { hermesPath, setHermesPath, detectHermesPath, isLoading } = useHermesStore()
  const [detecting, setDetecting] = useState(false)

  const handleDetectPath = async () => {
    setDetecting(true)
    try {
      const path = await detectHermesPath()
      if (path) {
        form.setFieldsValue({ hermesPath: path })
        message.success('已自动检测到 Hermes 配置目录')
      } else {
        message.warning('未检测到 Hermes Agent，请手动输入路径')
      }
    } catch {
      message.error('检测失败')
    }
    setDetecting(false)
  }

  const handleSavePath = async (values: { hermesPath: string }) => {
    try {
      setHermesPath(values.hermesPath)
      localStorage.setItem('hermesPath', values.hermesPath)
      message.success('路径设置成功')
    } catch {
      message.error('路径设置失败')
    }
  }

  return (
    <div>
      <PageInfo
        title="设置"
        description="配置 Hermes Web Manager 的基本设置，包括 Hermes Agent 配置目录路径等。"
        location="设置保存在浏览器 localStorage 中"
        operations={[
          '设置 Hermes 配置目录路径',
          '自动检测 Hermes 安装位置',
          '保存路径配置'
        ]}
        tips={[
          'Hermes 配置目录默认位于 ~/.hermes/',
          '配置目录应包含 config.yaml 文件',
          '路径设置保存在浏览器本地存储中',
          '更改路径后需要刷新页面以加载新数据'
        ]}
      />

      <Card title="Hermes 配置目录" variant="borderless">
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <Text type="secondary">
              Hermes Agent 的配置文件通常位于 ~/.hermes/ 目录。
              请确保该目录存在且包含 config.yaml 文件。
            </Text>
          </div>

          <Form
            form={form}
            layout="vertical"
            initialValues={{ hermesPath }}
            onFinish={handleSavePath}
          >
            <Form.Item
              name="hermesPath"
              label="Hermes 目录路径"
              rules={[{ required: true, message: '请输入路径' }]}
            >
              <Input
                placeholder="例如: /Users/用户名/.hermes"
                suffix={
                  <Button
                    type="text"
                    icon={<FolderOpenOutlined />}
                    onClick={handleDetectPath}
                    loading={detecting}
                  >
                    自动检测
                  </Button>
                }
              />
            </Form.Item>

            <Form.Item>
              <Space>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={isLoading}
                >
                  保存路径
                </Button>
                <Button onClick={handleDetectPath} loading={detecting}>
                  重新检测
                </Button>
              </Space>
            </Form.Item>
          </Form>

          {hermesPath && (
            <div style={{ marginTop: 16 }}>
              <Tag icon={<CheckCircleOutlined />} color="success">
                当前已配置的路径
              </Tag>
              <Text code style={{ marginLeft: 8 }}>
                {hermesPath}
              </Text>
            </div>
          )}
        </Space>
      </Card>

      <Card title="关于" variant="borderless" style={{ marginTop: 16 }}>
        <Space direction="vertical">
          <Text>
            <strong>Hermes Web Manager</strong> - Web 可视化管理平台
          </Text>
          <Text type="secondary">
            用于管理 Hermes Agent 的配置、会话、记忆和日志
          </Text>
          <Text type="secondary">
            版本: 1.0.0
          </Text>
        </Space>
      </Card>
    </div>
  )
}
