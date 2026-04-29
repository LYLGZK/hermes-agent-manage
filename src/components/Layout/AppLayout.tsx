import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Layout, Menu, theme, Typography, Space, Tag, message } from 'antd'
import {
  HomeOutlined,
  SettingOutlined,
  FileTextOutlined,
  DatabaseOutlined,
  BookOutlined,
  ReadOutlined,
  HistoryOutlined,
  FolderOutlined,
  RobotOutlined,
  ClockCircleOutlined,
  AuditOutlined,
  CloudServerOutlined,
  ApiOutlined,
  SaveOutlined,
  MessageOutlined,
  AppstoreOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useHermesStore } from '../../stores/hermesStore'
import { createLogger } from '../../utils/logger'

const log = createLogger('AppLayout')

const { Header, Sider, Content } = Layout
const { Text, Title } = Typography

const menuItems = [
  {
    key: '/',
    icon: <HomeOutlined />,
    label: '概览',
  },
  {
    key: '/chat',
    icon: <MessageOutlined />,
    label: '聊天',
  },
  {
    key: '/config',
    icon: <SettingOutlined />,
    label: '配置管理',
  },
  {
    key: '/models',
    icon: <CloudServerOutlined />,
    label: '模型管理',
  },
  {
    key: '/channels',
    icon: <ApiOutlined />,
    label: '渠道管理',
  },
  {
    key: '/agents',
    icon: <RobotOutlined />,
    label: 'Agent 管理',
  },
  {
    key: '/sessions',
    icon: <HistoryOutlined />,
    label: '会话管理',
  },
  {
    key: '/memories',
    icon: <DatabaseOutlined />,
    label: '记忆管理',
  },
  {
    key: '/checkpoints',
    icon: <SaveOutlined />,
    label: '检查点管理',
  },
  {
    key: '/scheduled-tasks',
    icon: <ClockCircleOutlined />,
    label: '定时任务',
  },
  {
    key: '/skills',
    icon: <BookOutlined />,
    label: '技能管理',
  },
  {
    key: '/plugins',
    icon: <AppstoreOutlined />,
    label: '插件管理',
  },
  {
    key: '/tools',
    icon: <ToolOutlined />,
    label: '工具管理',
  },
  {
    key: '/mcp-servers',
    icon: <ApiOutlined />,
    label: 'MCP管理',
  },
  {
    key: '/learn-center',
    icon: <ReadOutlined />,
    label: '学习中心',
  },
  {
    key: '/logs',
    icon: <FileTextOutlined />,
    label: '日志查看',
  },
  {
    key: '/operation-logs',
    icon: <AuditOutlined />,
    label: '操作日志',
  },
  {
    key: '/settings',
    icon: <FolderOutlined />,
    label: '设置',
  },
]

export default function AppLayout() {
  const navigate = useNavigate()
  const {
    token: { colorBgContainer, colorPrimary },
  } = theme.useToken()

  const { hermesPath, detectHermesPath, error, clearError } = useHermesStore()

  useEffect(() => {
    // 组件加载时自动检测 Hermes 路径
    const initHermesPath = async () => {
      // 先尝试从 localStorage 获取
      const savedPath = localStorage.getItem('hermesPath')
      log.debug('Saved path from localStorage:', savedPath)
      
      // 检查保存的路径是否有效
      if (savedPath && savedPath.trim() !== '' && savedPath.trim().length > 5) {
        useHermesStore.getState().setHermesPath(savedPath)
        log.debug('Using saved path:', savedPath)
      } else {
        // 清除无效的 localStorage 值
        if (savedPath !== null) {
          localStorage.removeItem('hermesPath')
        }
        // 自动检测
        log.debug('No valid saved path, trying to detect...')
        const path = await detectHermesPath()
        log.info('Detected path:', path)
        if (!path) {
          message.warning('未检测到 Hermes Agent，请先在设置中配置路径')
        } else {
          message.success(`已自动检测到 Hermes 配置目录: ${path}`)
        }
      }
    }

    initHermesPath()
  }, [])

  useEffect(() => {
    if (error) {
      message.error(error)
      clearError()
    }
  }, [error])

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key)
  }

  return (
    <Layout style={{ height: '100vh', overflow: 'hidden' }}>
      <Sider
        width={240}
        style={{
          background: colorBgContainer,
          borderRight: '1px solid rgba(255,255,255,0.1)',
          overflow: 'auto',
          height: '100vh',
          position: 'sticky',
          top: 0,
          left: 0,
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <Space>
            <RobotOutlined style={{ fontSize: 28, color: colorPrimary }} />
            <Title level={4} style={{ margin: 0, color: '#fff' }}>
              Hermes
            </Title>
          </Space>
        </div>

        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          onClick={handleMenuClick}
          items={menuItems}
          style={{
            background: 'transparent',
            borderRight: 'none',
          }}
        />
      </Sider>

      <Layout style={{ overflow: 'hidden' }}>
        {location.pathname !== '/learn-center' && (
          <Header
            style={{
              padding: '0 24px',
              background: colorBgContainer,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <Text style={{ color: '#a1a1aa' }}>
              {hermesPath ? (
                <>
                  <span>配置目录: </span>
                  <Tag color="blue">{hermesPath}</Tag>
                </>
              ) : (
                <Tag color="warning">未配置 Hermes 路径</Tag>
              )}
            </Text>
          </Header>
        )}

        <Content
          style={{
            padding: location.pathname === '/learn-center' ? 0 : 24,
            height: location.pathname === '/learn-center' ? '100%' : 'calc(100vh - 64px)',
            overflowY: 'auto',
            background: '#0a0a0a',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
