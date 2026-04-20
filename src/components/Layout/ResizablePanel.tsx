import { useState, useRef, useCallback, useEffect } from 'react'

interface ResizablePanelProps {
  children: React.ReactNode
  defaultWidth?: number
  defaultHeight?: number
  minWidth?: number
  maxWidth?: number
  minHeight?: number
  maxHeight?: number
  position: 'left' | 'right' | 'bottom'
  title?: string
  className?: string
}

export function ResizablePanel({
  children,
  defaultWidth = 256,
  defaultHeight = 200,
  minWidth = 180,
  maxWidth = 500,
  minHeight = 100,
  maxHeight = 600,
  position,
  title,
  className = '',
}: ResizablePanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [size, setSize] = useState(position === 'bottom' ? defaultHeight : defaultWidth)
  const [isResizing, setIsResizing] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const startPosRef = useRef(0)
  const startSizeRef = useRef(0)

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
    startPosRef.current = position === 'bottom' ? e.clientY : e.clientX
    startSizeRef.current = size
  }, [position, size])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizing) return

    const currentPos = position === 'bottom' ? e.clientY : e.clientX
    const delta = currentPos - startPosRef.current
    
    let newSize = startSizeRef.current
    if (position === 'left') {
      newSize = startSizeRef.current + delta
    } else if (position === 'right') {
      newSize = startSizeRef.current - delta
    } else {
      newSize = startSizeRef.current - delta
    }

    // 应用最小/最大限制
    const min = position === 'bottom' ? minHeight : minWidth
    const max = position === 'bottom' ? maxHeight : maxWidth
    newSize = Math.max(min, Math.min(max, newSize))

    setSize(newSize)
  }, [isResizing, position, minWidth, maxWidth, minHeight, maxHeight])

  const handleMouseUp = useCallback(() => {
    setIsResizing(false)
  }, [])

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = position === 'bottom' ? 'ns-resize' : 'ew-resize'
      document.body.style.userSelect = 'none'
    } else {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing, handleMouseMove, handleMouseUp, position])

  // 获取边框样式
  const getBorderStyle = () => {
    if (position === 'bottom') return { borderTop: '1px solid var(--border-color)' }
    if (position === 'left') return { borderRight: '1px solid var(--border-color)' }
    return { borderLeft: '1px solid var(--border-color)' }
  }

  // 收起状态下的渲染
  if (isCollapsed) {
    return (
      <div
        className="flex-shrink-0 flex flex-col"
        style={{
          backgroundColor: 'var(--panel-bg)',
          ...getBorderStyle(),
          width: position === 'bottom' ? '100%' : '40px',
          height: position === 'bottom' ? '40px' : '100%',
        }}
      >
        <div
          className="flex items-center justify-between p-2 cursor-pointer hover:bg-opacity-10 hover:bg-gray-500"
          onClick={() => setIsCollapsed(false)}
          style={{ 
            flexDirection: position === 'bottom' ? 'row' : 'column',
            height: position === 'bottom' ? '40px' : '100%',
          }}
        >
          <span 
            className="text-xs font-medium truncate"
            style={{ 
              color: 'var(--text-secondary)',
              writingMode: position === 'bottom' ? 'horizontal-tb' : 'vertical-rl',
              transform: position === 'right' ? 'rotate(180deg)' : 'none',
            }}
          >
            {title || '面板'}
          </span>
          <button
            className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700"
            style={{ color: 'var(--text-secondary)' }}
          >
            <svg 
              className="w-4 h-4" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
              style={{
                transform: position === 'left' ? 'rotate(90deg)' : 
                          position === 'right' ? 'rotate(-90deg)' : 
                          'rotate(180deg)',
              }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>
    )
  }

  // 展开状态下的渲染
  const resizeHandle = (
    <div
      onMouseDown={handleMouseDown}
      className={`absolute flex items-center justify-center hover:bg-blue-500/30 transition-colors ${
        position === 'bottom'
          ? 'top-0 left-0 right-0 h-4 cursor-ns-resize -translate-y-1/2'
          : position === 'left'
          ? 'top-0 right-0 bottom-0 w-4 cursor-ew-resize translate-x-1/2'
          : 'top-0 left-0 bottom-0 w-4 cursor-ew-resize -translate-x-1/2'
      }`}
      style={{ zIndex: 50 }}
      title="拖拽调整大小"
    >
      <div
        className={`rounded-full transition-all ${
          isResizing ? 'bg-blue-500 scale-125' : ''
        } ${position === 'bottom' ? 'w-12 h-1.5' : 'w-1.5 h-12'}`}
        style={{ backgroundColor: isResizing ? 'var(--accent-color)' : 'var(--border-color)' }}
      />
    </div>
  )

  return (
    <div
      ref={panelRef}
      className={`relative flex-shrink-0 flex flex-col ${className}`}
      style={{
        backgroundColor: 'var(--panel-bg)',
        ...getBorderStyle(),
        width: position === 'bottom' ? '100%' : size,
        height: position === 'bottom' ? size : '100%',
        minWidth: position === 'bottom' ? '100%' : minWidth,
        maxWidth: position === 'bottom' ? '100%' : maxWidth,
        minHeight: position === 'bottom' ? minHeight : '100%',
        maxHeight: position === 'bottom' ? maxHeight : '100%',
      }}
    >
      {resizeHandle}
      
      {/* 头部 */}
      <div
        className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-opacity-10 hover:bg-gray-500 select-none"
        style={{ 
          borderBottom: '1px solid var(--border-color)',
          flexShrink: 0,
        }}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setIsCollapsed(true)
        }}
      >
        <span className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
          {title || '面板'}
        </span>
        <button
          className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 pointer-events-none"
          style={{ color: 'var(--text-secondary)' }}
          title="收起"
        >
          <svg 
            className="w-4 h-4" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
            style={{
              transform: position === 'left' ? 'rotate(-90deg)' : 
                        position === 'right' ? 'rotate(90deg)' : 
                        'none',
            }}
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-hidden relative">
        {children}
      </div>
    </div>
  )
}
