import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { LoginPage } from './components/Auth/LoginPage'
import { ThemeProvider } from './components/Layout/ThemeProvider'
import { AppLayout } from './components/Layout/AppLayout'
import { AIBackgroundRemovalPage } from './pages/AIBackgroundRemovalPage'

/**
 * 应用主组件
 * 负责路由管理和用户认证状态控制
 */
function App() {
  // 用户登录状态 - 默认为 true，无需登录即可体验
  const [isAuthenticated, setIsAuthenticated] = useState(true)

  // 处理登录成功
  const handleLogin = () => {
    setIsAuthenticated(true)
  }

  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          {/* 登录页面 */}
          <Route 
            path="/login" 
            element={
              isAuthenticated ? 
                <Navigate to="/avatar" replace /> : 
                <LoginPage onLogin={handleLogin} />
            } 
          />
          {/* 头像编辑器路由 */}
          <Route 
            path="/avatar" 
            element={
              isAuthenticated ? 
                <AppLayout editor="avatar" /> : 
                <Navigate to="/login" replace />
            } 
          />
          {/* GIF编辑器路由 */}
          <Route 
            path="/gif" 
            element={
              isAuthenticated ? 
                <AppLayout editor="gif" /> : 
                <Navigate to="/login" replace />
            } 
          />
          {/* AI去背景页面路由 */}
          <Route 
            path="/remove-bg" 
            element={
              isAuthenticated ? 
                <AIBackgroundRemovalPage /> : 
                <Navigate to="/login" replace />
            } 
          />
          {/* 首页重定向 */}
          <Route 
            path="/" 
            element={
              <Navigate to={isAuthenticated ? "/avatar" : "/login"} replace />
            } 
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
