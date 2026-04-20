import { useNavigate, useLocation } from 'react-router-dom'
import { useState, useRef, useEffect } from 'react'
import { Toolbar } from './Toolbar'
import { LayersPanel } from './LayersPanel'
import { CanvasStage } from '../AvatarEditor/CanvasStage'
import { PropertiesPanel } from './PropertiesPanel'
import { GifEditor } from '../GifEditor'
import { ResizablePanel } from './ResizablePanel'
import { useEditorStore, type ThemeMode } from '@/store/editorStore'

interface AppLayoutProps {
  editor: 'avatar' | 'gif'
}

// Lucide Sun 图标
const SunIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>
)

// Lucide MoonStar 图标
const MoonStarIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    <path d="M19 3v4" />
    <path d="M21 5h-4" />
  </svg>
)

// Lucide Eye 图标
const EyeIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

// 获取主题图标
const getThemeIcon = (mode: ThemeMode) => {
  switch (mode) {
    case 'light':
      return <SunIcon />
    case 'dark':
      return <MoonStarIcon />
    case 'eyeCare':
      return <EyeIcon />
  }
}

// 导出格式选项
const exportFormats = [
  { value: 'png', label: 'PNG', mimeType: 'image/png' },
  { value: 'jpg', label: 'JPG', mimeType: 'image/jpeg' },
  { value: 'webp', label: 'WebP', mimeType: 'image/webp' },
]

/**
 * 导出下拉菜单组件
 */
function ExportDropdown() {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // 点击外部关闭下拉菜单
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleExport = (format: string, mimeType: string) => {
    // 触发自定义事件，传递格式信息
    window.dispatchEvent(new CustomEvent('avatar-export', { detail: { format, mimeType } }))
    setIsOpen(false)
  }

  return (
    <div ref={dropdownRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-1.5 text-sm rounded-lg transition-all duration-200 flex items-center gap-1.5"
        style={{ 
          backgroundColor: 'var(--accent-color)',
          color: '#ffffff'
        }}
        title="导出"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" x2="12" y1="15" y2="3" />
        </svg>
        导出
        <svg 
          className={`w-3 h-3 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24" 
          strokeWidth={2} 
          strokeLinecap="round" 
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <div 
          className="absolute right-0 top-full mt-1 py-1 rounded-lg shadow-lg z-50 min-w-[120px]"
          style={{ 
            backgroundColor: 'var(--panel-bg)',
            border: '1px solid var(--border-color)'
          }}
        >
          {exportFormats.map((format) => (
            <button
              key={format.value}
              onClick={() => handleExport(format.value, format.mimeType)}
              className="w-full px-4 py-2 text-sm text-left transition-colors hover:bg-opacity-10 hover:bg-gray-500 flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
              {format.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * 应用布局组件
 * 采用潮流玻璃拟态设计风格，支持主题切换
 * 所有面板支持拖拽调整大小和收起
 */
export function AppLayout({ editor }: AppLayoutProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const theme = useEditorStore((state) => state.theme)
  const setTheme = useEditorStore((state) => state.setTheme)

  const isAvatar = editor === 'avatar'
  const [zoom, setZoom] = useState(100)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const panStartRef = useRef({ x: 0, y: 0 })

  const themeConfigs: Record<ThemeMode, { label: string; color: string }> = {
    light: { label: '浅色', color: '#fbbf24' },
    dark: { label: '深色', color: '#60a5fa' },
    eyeCare: { label: '护眼', color: '#d4a574' },
  }

  // 放大
  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev + 10, 200))
  }

  // 缩小
  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev - 10, 50))
  }

  // 重置缩放
  const handleZoomReset = () => {
    setZoom(100)
    setPan({ x: 0, y: 0 })
  }

  // 切换主题
  const cycleTheme = () => {
    const modes: ThemeMode[] = ['light', 'dark', 'eyeCare']
    const currentIndex = modes.indexOf(theme.mode)
    const nextIndex = (currentIndex + 1) % modes.length
    setTheme({ mode: modes[nextIndex] })
  }

  // 处理画布拖拽开始
  const handlePanStart = (e: React.MouseEvent) => {
    // 只有按住空格键或中键时才拖拽
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      setIsPanning(true)
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y }
      e.preventDefault()
    }
  }

  // 处理画布拖拽移动
  const handlePanMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStartRef.current.x,
        y: e.clientY - panStartRef.current.y
      })
    }
  }

  // 处理画布拖拽结束
  const handlePanEnd = () => {
    setIsPanning(false)
  }

  return (
    <div className="h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-primary)' }}>
      {/* 顶部导航栏 - 玻璃拟态设计 */}
      <header 
        className="h-16 flex items-center px-6 justify-between sticky top-0 z-50 backdrop-blur-xl border-b transition-all duration-300"
        style={{ 
          backgroundColor: 'rgba(var(--bg-secondary-rgb), 0.8)',
          borderColor: 'var(--border-color)'
        }}
      >
        <div className="flex items-center gap-8">
          {/* Logo - 渐变动画 */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-violet-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/30 animate-pulse-slow">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                {isAvatar ? '头像编辑器' : 'GIF编辑器'}
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>创意无限</p>
            </div>
          </div>
          
          {/* 导航菜单 - 胶囊设计 */}
          <nav className="flex gap-2 p-1 rounded-2xl" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
            {/* 头像制作 - Lucide circle-user-round */}
            <button
              onClick={() => navigate('/avatar')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-2
                ${location.pathname === '/avatar'
                  ? 'shadow-lg scale-105'
                  : 'hover:scale-105'
                }`}
              style={{
                backgroundColor: location.pathname === '/avatar' ? 'var(--accent-color)' : 'transparent',
                color: location.pathname === '/avatar' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                <path d="M9 9h.01" />
                <path d="M15 9h.01" />
                <path d="M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10z" />
              </svg>
              <span>头像制作</span>
            </button>

            {/* GIF制作 - Lucide image */}
            <button
              onClick={() => navigate('/gif')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-2
                ${location.pathname === '/gif'
                  ? 'shadow-lg scale-105'
                  : 'hover:scale-105'
                }`}
              style={{
                backgroundColor: location.pathname === '/gif' ? 'var(--accent-color)' : 'transparent',
                color: location.pathname === '/gif' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
              <span>GIF制作</span>
            </button>

            {/* 智能抠图 - Lucide scissors */}
            <button
              onClick={() => navigate('/remove-bg')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-2
                ${location.pathname === '/remove-bg'
                  ? 'shadow-lg scale-105'
                  : 'hover:scale-105'
                }`}
              style={{
                backgroundColor: location.pathname === '/remove-bg' ? 'var(--accent-color)' : 'transparent',
                color: location.pathname === '/remove-bg' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <circle cx="6" cy="6" r="3" />
                <path d="M8.12 8.12 12 12" />
                <path d="M20 4 8.12 15.88" />
                <circle cx="6" cy="18" r="3" />
                <path d="M14.8 14.8 20 20" />
              </svg>
              <span>智能抠图</span>
            </button>
          </nav>
        </div>

        {/* 右侧操作区 */}
        <div className="flex items-center gap-3">
          {/* 主题切换按钮 */}
          <button
            onClick={cycleTheme}
            className="flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-300 hover:scale-105 shadow-md"
            style={{
              backgroundColor: themeConfigs[theme.mode].color,
              color: '#ffffff'
            }}
            title={`当前主题: ${themeConfigs[theme.mode].label} (点击切换)`}
          >
            {getThemeIcon(theme.mode)}
            <span className="text-sm font-medium">{themeConfigs[theme.mode].label}</span>
          </button>

          <div className="w-px h-6 mx-1" style={{ backgroundColor: 'var(--border-color)' }} />
          
          {/* 帮助按钮 */}
          <button 
            className="p-2.5 rounded-xl transition-all duration-300 hover:scale-110"
            style={{ color: 'var(--text-secondary)' }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
          
          {/* 设置按钮 */}
          <button 
            className="p-2.5 rounded-xl transition-all duration-300 hover:scale-110"
            style={{ color: 'var(--text-secondary)' }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>

          <div className="w-px h-6 mx-1" style={{ backgroundColor: 'var(--border-color)' }} />
          
          {/* 用户头像 */}
          <button 
            className="flex items-center gap-3 px-3 py-1.5 rounded-xl transition-all duration-300 hover:scale-105"
            style={{ backgroundColor: 'var(--bg-tertiary)' }}
          >
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-lg">
              用
            </div>
            <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>用户昵称</span>
          </button>
        </div>
      </header>

      {/* 主内容区 */}
      <div className="flex-1 flex overflow-hidden" style={{ backgroundColor: 'var(--bg-primary)' }}>
        {isAvatar ? (
          // 头像编辑布局：左侧工具栏 + 中间画布(顶部工具栏) + 右侧属性面板
          <>
            <ResizablePanel 
              position="left" 
              title="工具栏"
              defaultWidth={300}
              minWidth={280}
              maxWidth={400}
            >
              <Toolbar />
            </ResizablePanel>
            
            <ResizablePanel 
              position="left" 
              title="图层"
              defaultWidth={200}
              minWidth={150}
              maxWidth={350}
            >
              <LayersPanel />
            </ResizablePanel>
            
            {/* 中间区域：顶部工具栏 + 画布 */}
            <div className="flex-1 flex flex-col min-w-0">
              {/* 顶部操作栏 */}
              <div 
                className="flex items-center justify-between px-4 py-2 border-b"
                style={{ 
                  backgroundColor: 'var(--panel-bg)',
                  borderColor: 'var(--border-color)'
                }}
              >
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleZoomOut}
                    className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center"
                    style={{ 
                      backgroundColor: 'var(--bg-tertiary)',
                      color: 'var(--text-secondary)'
                    }}
                    title="缩小"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" />
                      <path d="m21 21-4.3-4.3" />
                      <path d="M8 11h6" />
                    </svg>
                  </button>
                  <button
                    onClick={handleZoomReset}
                    className="px-2 py-1 rounded-lg transition-all duration-200 text-sm font-medium min-w-[50px]"
                    style={{ 
                      backgroundColor: 'var(--bg-tertiary)',
                      color: 'var(--text-secondary)'
                    }}
                    title="重置缩放"
                  >
                    {zoom}%
                  </button>
                  <button
                    onClick={handleZoomIn}
                    className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center"
                    style={{ 
                      backgroundColor: 'var(--bg-tertiary)',
                      color: 'var(--text-secondary)'
                    }}
                    title="放大"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" />
                      <path d="m21 21-4.3-4.3" />
                      <path d="M11 8v6" />
                      <path d="M8 11h6" />
                    </svg>
                  </button>
                  <div className="w-px h-6 mx-1" style={{ backgroundColor: 'var(--border-color)' }} />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => useEditorStore.getState().undo()}
                    className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center"
                    style={{ 
                      backgroundColor: 'var(--bg-tertiary)',
                      color: 'var(--text-secondary)'
                    }}
                    title="撤销 (Ctrl+Z)"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 7v6h6" />
                      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                    </svg>
                  </button>
                  <button
                    onClick={() => useEditorStore.getState().redo()}
                    className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center"
                    style={{ 
                      backgroundColor: 'var(--bg-tertiary)',
                      color: 'var(--text-secondary)'
                    }}
                    title="重做 (Ctrl+Shift+Z)"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 7v6h-6" />
                      <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
                    </svg>
                  </button>
                  <div className="w-px h-6 mx-1" style={{ backgroundColor: 'var(--border-color)' }} />
                  <button
                    onClick={() => {
                      const selectedId = useEditorStore.getState().selectedId
                      if (selectedId) {
                        useEditorStore.getState().removeLayer(selectedId)
                      }
                    }}
                    className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center"
                    style={{ 
                      backgroundColor: 'var(--bg-tertiary)',
                      color: '#ef4444'
                    }}
                    title="删除选中图层 (Delete)"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </button>
                  <div className="w-px h-6 mx-1" style={{ backgroundColor: 'var(--border-color)' }} />
                  <ExportDropdown />
                </div>
              </div>
              
              {/* 画布区域 - 铺满整个中间区域，overflow: hidden 防止影响页面布局 */}
              <div 
                className={`flex-1 relative overflow-hidden ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
                style={{ backgroundColor: '#ffffff' }}
                onWheel={(e) => {
                  // 只在画布区域内响应滚轮缩放，不影响页面布局
                  e.preventDefault()
                  e.stopPropagation()
                  const delta = e.deltaY || e.deltaX
                  if (delta > 0) {
                    setZoom(prev => Math.max(prev - 10, 50))
                  } else {
                    setZoom(prev => Math.min(prev + 10, 200))
                  }
                }}
                onMouseDown={handlePanStart}
                onMouseMove={handlePanMove}
                onMouseUp={handlePanEnd}
                onMouseLeave={handlePanEnd}
              >
                <CanvasStage zoom={zoom} pan={pan} isPanning={isPanning} />
              </div>
            </div>
            
            <ResizablePanel 
              position="right" 
              title="属性"
              defaultWidth={280}
              minWidth={200}
              maxWidth={400}
            >
              <PropertiesPanel />
            </ResizablePanel>
          </>
        ) : (
          // GIF编辑布局
          <div 
            className="flex-1 flex items-center justify-center p-6"
            style={{ backgroundColor: 'var(--canvas-bg)' }}
          >
            <GifEditor />
          </div>
        )}
      </div>
      
    </div>
  )
}
