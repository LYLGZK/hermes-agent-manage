import { Routes, Route } from 'react-router-dom'
import AppLayout from './components/Layout/AppLayout'
import Home from './pages/Home'
import ConfigPage from './pages/Config'
import ModelsPage from './pages/Models'
import ChannelsPage from './pages/Channels'
import AgentsPage from './pages/Agents'
import SessionsPage from './pages/Sessions'
import SessionDetailPage from './pages/SessionDetail'
import MemoriesPage from './pages/Memories'
import CheckpointsPage from './pages/Checkpoints'
import SkillsPage from './pages/Skills'
import SkillDetailPage from './pages/SkillDetail'
import LogsPage from './pages/Logs'
import PluginsPage from './pages/Plugins'
import ToolsPage from './pages/Tools'
import McpServersPage from './pages/McpServers'
import McpServerDetailPage from './pages/McpServerDetail'
import McpToolDetailPage from './pages/McpToolDetail'
import LearnCenterPage from './pages/LearnCenter'
import SettingsPage from './pages/Settings'
import ScheduledTasksPage from './pages/ScheduledTasks'
import OperationLogsPage from './pages/OperationLogs'
import ChatPage from './pages/Chat'

function App() {
  return (
    <Routes>
      <Route path="/" element={<AppLayout />}>
        <Route index element={<Home />} />
        <Route path="config" element={<ConfigPage />} />
        <Route path="models" element={<ModelsPage />} />
        <Route path="channels" element={<ChannelsPage />} />
        <Route path="agents" element={<AgentsPage />} />
        <Route path="sessions" element={<SessionsPage />} />
        <Route path="sessions/:sessionId" element={<SessionDetailPage />} />
        <Route path="memories" element={<MemoriesPage />} />
        <Route path="checkpoints" element={<CheckpointsPage />} />
        <Route path="scheduled-tasks" element={<ScheduledTasksPage />} />
        <Route path="skills" element={<SkillsPage />} />
        <Route path="skills/:skillId" element={<SkillDetailPage />} />
        <Route path="plugins" element={<PluginsPage />} />
        <Route path="tools" element={<ToolsPage />} />
        <Route path="mcp-servers" element={<McpServersPage />} />
        <Route path="mcp-servers/:serverName" element={<McpServerDetailPage />} />
        <Route path="mcp-servers/:serverName/:toolName" element={<McpToolDetailPage />} />
        <Route path="learn-center" element={<LearnCenterPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="operation-logs" element={<OperationLogsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="chat" element={<ChatPage />} />
      </Route>
    </Routes>
  )
}

export default App
