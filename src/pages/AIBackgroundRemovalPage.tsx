import { useState, useRef, useCallback, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import { useEditorStore, type ThemeMode } from '@/store/editorStore'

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

// 历史记录条目类型
interface HistoryEntry {
  maskData: ImageData
  timestamp: number
}

export function AIBackgroundRemovalPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const theme = useEditorStore((state) => state.theme)
  const setTheme = useEditorStore((state) => state.setTheme)
  
  // 默认使用示例图片
  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(null)
  const [hasImage, setHasImage] = useState(false)
  const [resultImage, setResultImage] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [mode, setMode] = useState<'keep' | 'remove'>('keep')
  const [brushSize, setBrushSize] = useState(30)
  const [isDrawing, setIsDrawing] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)
  
  // 缩放相关状态
  const [zoom, setZoom] = useState(100)
  const [isZooming, setIsZooming] = useState(false)
  
  // 历史记录状态
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const maxHistorySize = 20
  
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const displayCanvasRef = useRef<HTMLCanvasElement>(null)
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const canvasContainerRef = useRef<HTMLDivElement>(null)
  
  const themeConfigs: Record<ThemeMode, { label: string; color: string }> = {
    light: { label: '浅色', color: '#fbbf24' },
    dark: { label: '深色', color: '#60a5fa' },
    eyeCare: { label: '护眼', color: '#d4a574' },
  }
  
  // 切换主题
  const cycleTheme = () => {
    const modes: ThemeMode[] = ['light', 'dark', 'eyeCare']
    const currentIndex = modes.indexOf(theme.mode)
    const nextIndex = (currentIndex + 1) % modes.length
    setTheme({ mode: modes[nextIndex] })
  }

  // 保存历史记录
  const saveToHistory = useCallback(() => {
    if (!maskCanvasRef.current) return
    
    const maskCtx = maskCanvasRef.current.getContext('2d')
    if (!maskCtx) return
    
    const maskData = maskCtx.getImageData(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height)
    
    setHistory(prev => {
      // 删除当前索引之后的历史记录
      const newHistory = prev.slice(0, historyIndex + 1)
      // 添加新的历史记录
      newHistory.push({
        maskData,
        timestamp: Date.now()
      })
      // 限制历史记录数量
      if (newHistory.length > maxHistorySize) {
        newHistory.shift()
      }
      return newHistory
    })
    setHistoryIndex(prev => Math.min(prev + 1, maxHistorySize - 1))
  }, [historyIndex])

  // 撤销
  const handleUndo = useCallback(() => {
    if (historyIndex <= 0 || !maskCanvasRef.current) return
    
    const newIndex = historyIndex - 1
    const historyEntry = history[newIndex]
    
    const maskCtx = maskCanvasRef.current.getContext('2d')
    if (maskCtx) {
      maskCtx.putImageData(historyEntry.maskData, 0, 0)
    }
    
    setHistoryIndex(newIndex)
    updateDisplay()
  }, [history, historyIndex])

  // 重做
  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1 || !maskCanvasRef.current) return
    
    const newIndex = historyIndex + 1
    const historyEntry = history[newIndex]
    
    const maskCtx = maskCanvasRef.current.getContext('2d')
    if (maskCtx) {
      maskCtx.putImageData(historyEntry.maskData, 0, 0)
    }
    
    setHistoryIndex(newIndex)
    updateDisplay()
  }, [history, historyIndex])

  // 初始化画布
  const initCanvas = (img: HTMLImageElement) => {
    const canvas = canvasRef.current
    const displayCanvas = displayCanvasRef.current
    if (!canvas || !displayCanvas) return
    
    // 使用原图尺寸，保持清晰度
    const width = img.width
    const height = img.height
    
    canvas.width = width
    canvas.height = height
    displayCanvas.width = width
    displayCanvas.height = height
    
    // 绘制原图
    const ctx = canvas.getContext('2d')
    const displayCtx = displayCanvas.getContext('2d')
    if (ctx && displayCtx) {
      ctx.drawImage(img, 0, 0)
    }

    // 初始化遮罩画布（默认全部删除-黑色，用户涂抹保留的区域-白色）
    const mask = document.createElement('canvas')
    mask.width = width
    mask.height = height
    const maskCtx = mask.getContext('2d')
    if (maskCtx) {
      maskCtx.fillStyle = 'black'  // 默认全部删除
      maskCtx.fillRect(0, 0, mask.width, mask.height)
    }
    maskCanvasRef.current = mask

    // 显示原图（不添加遮罩）
    if (displayCtx) {
      displayCtx.drawImage(img, 0, 0)
    }
    
    // 重置历史记录
    setHistory([])
    setHistoryIndex(-1)
    
    // 保存初始状态到历史记录
    if (maskCtx) {
      const initialMaskData = maskCtx.getImageData(0, 0, mask.width, mask.height)
      setHistory([{ maskData: initialMaskData, timestamp: Date.now() }])
      setHistoryIndex(0)
    }
  }

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        setOriginalImage(img)
        setHasImage(true)
        setResultImage(null)
        setZoom(100)
        // 使用 setTimeout 确保 canvas ref 已经准备好
        setTimeout(() => initCanvas(img), 0)
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.webp'],
    },
    maxFiles: 1,
  })

  // 获取鼠标在画布上的坐标
  const getCanvasCoordinates = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current
    if (!canvas) return { x: 0, y: 0 }

    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height

    // 计算坐标并限制在画布范围内
    let x = (e.clientX - rect.left) * scaleX
    let y = (e.clientY - rect.top) * scaleY

    // 限制坐标在画布边界内
    x = Math.max(0, Math.min(x, canvas.width))
    y = Math.max(0, Math.min(y, canvas.height))

    return { x, y }
  }

  // 更新显示
  const updateDisplay = () => {
    const canvas = canvasRef.current
    const displayCanvas = displayCanvasRef.current
    const maskCanvas = maskCanvasRef.current
    if (!canvas || !displayCanvas || !maskCanvas) return

    const displayCtx = displayCanvas.getContext('2d')
    const maskCtx = maskCanvas.getContext('2d')
    if (!displayCtx || !maskCtx) return

    // 获取遮罩数据
    const maskData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height)

    // 检查是否有任何白色像素（用户涂抹的区域）
    let hasWhitePixel = false
    for (let i = 0; i < maskData.data.length; i += 4) {
      if (maskData.data[i] >= 128) {
        hasWhitePixel = true
        break
      }
    }

    // 绘制原图到显示画布
    displayCtx.clearRect(0, 0, displayCanvas.width, displayCanvas.height)
    displayCtx.drawImage(canvas, 0, 0)

    // 只有当用户有涂抹时才应用遮罩效果
    if (hasWhitePixel) {
      // 获取图像数据
      const imageData = displayCtx.getImageData(0, 0, displayCanvas.width, displayCanvas.height)

      // 应用遮罩 - 白色区域（已涂抹）显示红色半透明，黑色区域（未涂抹）保持原图
      for (let i = 0; i < maskData.data.length; i += 4) {
        const maskValue = maskData.data[i]
        if (maskValue >= 128) {
          // 白色区域（已涂抹）：显示红色半透明遮罩（表示要保留）
          imageData.data[i] = 255     // R
          imageData.data[i + 1] = 0   // G
          imageData.data[i + 2] = 0   // B
          imageData.data[i + 3] = 100 // A (半透明红色)
        }
        // 黑色区域（未涂抹）：保持原图不变（表示要删除）
      }

      displayCtx.putImageData(imageData, 0, 0)
    }
  }

  // 在遮罩上绘制
  const drawOnMask = (x: number, y: number) => {
    const maskCanvas = maskCanvasRef.current
    if (!maskCanvas) return

    const maskCtx = maskCanvas.getContext('2d')
    if (!maskCtx) return

    // 设置绘制样式
    maskCtx.beginPath()
    maskCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2)
    // 模式：keep = 标记保留（白色），remove = 取消标记（黑色）
    maskCtx.fillStyle = mode === 'keep' ? 'white' : 'black'
    maskCtx.fill()

    // 立即更新显示
    updateDisplay()
  }

  // 鼠标事件处理
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true)
    // 保存当前状态到历史记录（开始绘制前）
    saveToHistory()
    const { x, y } = getCanvasCoordinates(e)
    drawOnMask(x, y)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return
    const { x, y } = getCanvasCoordinates(e)
    drawOnMask(x, y)
  }

  const handleMouseUp = () => {
    setIsDrawing(false)
  }

  const handleMouseLeave = () => {
    setIsDrawing(false)
  }

  // 滚轮缩放处理
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (!hasImage) return
    
    e.preventDefault()
    
    const delta = e.deltaY || e.deltaX
    const zoomFactor = delta > 0 ? 0.9 : 1.1
    
    setZoom(prev => {
      const newZoom = Math.round(prev * zoomFactor)
      return Math.max(50, Math.min(200, newZoom))
    })
  }, [hasImage])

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
  }

  // 重置
  const handleReset = () => {
    if (!maskCanvasRef.current || !originalImage || !canvasRef.current || !displayCanvasRef.current) return

    const maskCtx = maskCanvasRef.current.getContext('2d')
    if (maskCtx) {
      maskCtx.fillStyle = 'black'  // 重置为全部删除
      maskCtx.fillRect(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height)
    }

    const ctx = canvasRef.current.getContext('2d')
    const displayCtx = displayCanvasRef.current.getContext('2d')
    if (ctx && displayCtx) {
      ctx.drawImage(originalImage, 0, 0, canvasRef.current.width, canvasRef.current.height)
      // 恢复显示原图
      displayCtx.clearRect(0, 0, displayCanvasRef.current.width, displayCanvasRef.current.height)
      displayCtx.drawImage(originalImage, 0, 0, displayCanvasRef.current.width, displayCanvasRef.current.height)
    }

    setResultImage(null)
    
    // 保存重置后的状态到历史记录
    if (maskCtx) {
      const resetMaskData = maskCtx.getImageData(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height)
      setHistory(prev => {
        const newHistory = prev.slice(0, historyIndex + 1)
        newHistory.push({ maskData: resetMaskData, timestamp: Date.now() })
        if (newHistory.length > maxHistorySize) {
          newHistory.shift()
        }
        return newHistory
      })
      setHistoryIndex(prev => Math.min(prev + 1, maxHistorySize - 1))
    }
  }

  // 应用抠图
  const handleApply = async () => {
    const canvas = canvasRef.current
    const maskCanvas = maskCanvasRef.current
    if (!canvas || !maskCanvas) return

    setIsProcessing(true)

    try {
      // 获取遮罩数据
      const maskCtx = maskCanvas.getContext('2d')
      if (!maskCtx) return

      const maskData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height)
      
      // 找到保留区域的边界框
      let minX = canvas.width
      let minY = canvas.height
      let maxX = 0
      let maxY = 0
      let hasContent = false

      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const index = (y * canvas.width + x) * 4
          const maskValue = maskData.data[index]
          if (maskValue >= 128) {
            hasContent = true
            minX = Math.min(minX, x)
            minY = Math.min(minY, y)
            maxX = Math.max(maxX, x)
            maxY = Math.max(maxY, y)
          }
        }
      }

      if (!hasContent) {
        alert('请先涂抹要保留的区域')
        setIsProcessing(false)
        return
      }

      // 计算保留区域的宽度和高度
      const contentWidth = maxX - minX + 1
      const contentHeight = maxY - minY + 1

      // 添加边距（padding）让内容周围有留白
      const padding = Math.max(20, Math.floor(Math.max(contentWidth, contentHeight) * 0.05)) // 至少20px或5%的边距
      const resultWidth = contentWidth + padding * 2
      const resultHeight = contentHeight + padding * 2

      // 创建临时画布，提取保留区域（使用原图分辨率）
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = contentWidth
      tempCanvas.height = contentHeight
      const tempCtx = tempCanvas.getContext('2d')
      if (!tempCtx) return

      // 绘制原图的保留区域（保持原图分辨率）
      tempCtx.drawImage(canvas, minX, minY, contentWidth, contentHeight, 0, 0, contentWidth, contentHeight)

      // 应用遮罩到临时画布
      const tempImageData = tempCtx.getImageData(0, 0, contentWidth, contentHeight)
      for (let y = 0; y < contentHeight; y++) {
        for (let x = 0; x < contentWidth; x++) {
          const maskIndex = ((minY + y) * canvas.width + (minX + x)) * 4
          const tempIndex = (y * contentWidth + x) * 4
          const maskValue = maskData.data[maskIndex]
          if (maskValue < 128) {
            // 黑色区域（未涂抹）：设为透明
            tempImageData.data[tempIndex + 3] = 0
          }
        }
      }
      tempCtx.putImageData(tempImageData, 0, 0)

      // 创建最终结果画布，添加边距
      const resultCanvas = document.createElement('canvas')
      resultCanvas.width = resultWidth
      resultCanvas.height = resultHeight
      const resultCtx = resultCanvas.getContext('2d')
      if (!resultCtx) return

      // 将保留的内容绘制到结果画布（带边距）
      resultCtx.drawImage(tempCanvas, padding, padding)

      const resultUrl = resultCanvas.toDataURL('image/png')
      setResultImage(resultUrl)
    } catch (error) {
      console.error('Cutout failed:', error)
      alert('抠图失败')
    } finally {
      setIsProcessing(false)
    }
  }

  // 下载结果
  const handleDownload = () => {
    if (!resultImage) return
    
    const a = document.createElement('a')
    a.href = resultImage
    a.download = '抠图结果.png'
    a.click()
  }

  // 查看原图/效果图切换
  const toggleOriginal = () => {
    setShowOriginal(!showOriginal)
    const displayCanvas = displayCanvasRef.current
    const canvas = canvasRef.current
    if (!displayCanvas || !canvas) return
    
    const displayCtx = displayCanvas.getContext('2d')
    if (!displayCtx) return
    
    if (!showOriginal) {
      // 显示原图
      displayCtx.drawImage(canvas, 0, 0)
    } else {
      // 显示效果图
      updateDisplay()
    }
  }

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 撤销 Ctrl+Z
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        handleUndo()
      }
      // 重做 Ctrl+Shift+Z 或 Ctrl+Y
      else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault()
        handleRedo()
      }
      // 删除/清除 Delete 键
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        handleReset()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleUndo, handleRedo])

  return (
    <div className="h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-primary)' }}>
      {/* 顶部导航栏 */}
      <header 
        className="h-16 flex items-center px-6 justify-between sticky top-0 z-50 backdrop-blur-xl border-b transition-all duration-300"
        style={{ 
          backgroundColor: 'rgba(var(--bg-secondary-rgb), 0.8)',
          borderColor: 'var(--border-color)'
        }}
      >
        <div className="flex items-center gap-8">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-violet-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/30">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>智能抠图</h1>
              <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>手动涂抹，精准抠图</p>
            </div>
          </div>
          
          {/* 导航菜单 */}
          <nav className="flex gap-2 p-1 rounded-2xl" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
            <button
              onClick={() => navigate('/avatar')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-2`}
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

            <button
              onClick={() => navigate('/gif')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-2`}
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

            <button
              onClick={() => navigate('/remove-bg')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-2`}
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
        {/* 左侧工具栏 */}
        <div 
          className="w-64 border-r p-4 flex flex-col gap-4"
          style={{ 
            backgroundColor: 'var(--panel-bg)',
            borderColor: 'var(--border-color)'
          }}
        >
          {/* 模式选择 */}
          <div>
            <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>涂抹模式</h3>
            <div className="space-y-2">
              <button
                onClick={() => setMode('keep')}
                className={`w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  mode === 'keep'
                    ? 'bg-red-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                标记保留
              </button>
              <button
                onClick={() => setMode('remove')}
                className={`w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  mode === 'remove'
                    ? 'bg-green-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                取消标记
              </button>
            </div>
            <p className="text-xs mt-2" style={{ color: 'var(--text-tertiary)' }}>
              涂抹要保留的区域，红色部分将被保留
            </p>
          </div>

          {/* 笔刷大小 */}
          <div>
            <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>笔刷大小</h3>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="5"
                max="100"
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="flex-1"
              />
              <span className="text-sm w-8">{brushSize}</span>
            </div>
            {/* 笔刷预览 */}
            <div className="mt-3 flex items-center justify-center h-16 border rounded-lg" style={{ borderColor: 'var(--border-color)' }}>
              <div 
                className="rounded-full"
                style={{ 
                  width: Math.min(brushSize, 60), 
                  height: Math.min(brushSize, 60),
                  backgroundColor: mode === 'keep' ? '#22c55e' : '#ef4444'
                }}
              />
            </div>
          </div>

          {/* 查看选项 */}
          <div>
            <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>查看</h3>
            <button
              onClick={toggleOriginal}
              className={`w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                showOriginal 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-gray-100 hover:bg-gray-200'
              }`}
            >
              {showOriginal ? '显示标记' : '查看原图'}
            </button>
          </div>

          {/* 操作按钮 */}
          <div className="mt-auto space-y-2">
            {hasImage && (
              <button
                onClick={open}
                className="w-full py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
                style={{ 
                  backgroundColor: 'var(--accent-color)',
                  color: '#ffffff'
                }}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                上传新图片
              </button>
            )}
            <button
              onClick={handleReset}
              disabled={!hasImage}
              className="w-full py-2 px-3 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              style={{ 
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-secondary)'
              }}
            >
              重置
            </button>
          </div>
        </div>

        {/* 中间画布区域 */}
        <div 
          ref={containerRef}
          className="flex-1 flex flex-col relative"
        >
          
          {/* 拖拽提示 */}
          {isDragActive && (
            <div className="absolute inset-0 bg-blue-500/20 z-50 flex items-center justify-center">
              <div className="bg-white rounded-xl p-8 shadow-2xl">
                <p className="text-xl font-medium text-blue-600">松开以上传图片</p>
              </div>
            </div>
          )}
          
          {/* 画布顶部工具栏 */}
          {hasImage && (
            <div 
              className="flex items-center justify-between px-4 py-2 border-b"
              style={{ 
                backgroundColor: 'var(--panel-bg)',
                borderColor: 'var(--border-color)'
              }}
            >
              <div className="flex items-center gap-2">
                {/* 缩小按钮 */}
                <button
                  onClick={handleZoomOut}
                  disabled={zoom <= 50}
                  className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center disabled:opacity-30"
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
                
                {/* 缩放比例显示 */}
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
                
                {/* 放大按钮 */}
                <button
                  onClick={handleZoomIn}
                  disabled={zoom >= 200}
                  className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center disabled:opacity-30"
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
                
                {/* 撤销按钮 */}
                <button
                  onClick={handleUndo}
                  disabled={historyIndex <= 0}
                  className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center disabled:opacity-30"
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
                
                {/* 重做按钮 */}
                <button
                  onClick={handleRedo}
                  disabled={historyIndex >= history.length - 1}
                  className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center disabled:opacity-30"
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
                
                {/* 删除/清除按钮 */}
                <button
                  onClick={handleReset}
                  className="p-2 rounded-lg transition-all duration-200 flex items-center justify-center"
                  style={{ 
                    backgroundColor: 'var(--bg-tertiary)',
                    color: '#ef4444'
                  }}
                  title="清除所有标记 (Delete)"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  </svg>
                </button>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                  滚轮缩放画布
                </span>
              </div>
            </div>
          )}
          
          <div 
            className="flex-1 flex items-center justify-center p-6 overflow-auto relative"
            style={{ 
              backgroundColor: '#808080',
              backgroundImage: `
                linear-gradient(45deg, #707070 25%, transparent 25%),
                linear-gradient(-45deg, #707070 25%, transparent 25%),
                linear-gradient(45deg, transparent 75%, #707070 75%),
                linear-gradient(-45deg, transparent 75%, #707070 75%)
              `,
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px'
            }}
            onWheel={handleWheel}
          >
            {/* 拖拽上传输入框 - 只在无图片时启用 */}
            {!hasImage && (
              <>
                <input {...getInputProps()} />
                {/* 上传区域 */}
                <div 
                  {...getRootProps()}
                  className={`
                    border-2 border-dashed rounded-xl p-16 text-center cursor-pointer transition-all duration-200
                    ${isDragActive 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'hover:border-gray-400'
                    }
                  `}
                  style={{ 
                    borderColor: isDragActive ? 'var(--accent-color)' : 'var(--border-color)',
                    backgroundColor: isDragActive ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)'
                  }}
                >
                  <svg className="w-20 h-20 mx-auto mb-6" style={{ color: 'var(--text-tertiary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-xl font-medium mb-3" style={{ color: 'var(--text-primary)' }}>
                    点击或拖拽上传图片
                  </p>
                  <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>支持 PNG, JPG, WebP 格式</p>
                </div>
              </>
            )}
            
            {hasImage && (
              <div
                ref={canvasContainerRef}
                className="relative shadow-2xl transition-transform duration-200 ease-out"
                onClick={(e) => e.stopPropagation()}
                style={{
                  transform: `scale(${zoom / 100})`,
                  transformOrigin: 'center center',
                  backgroundImage: `
                    linear-gradient(45deg, #e0e0e0 25%, transparent 25%),
                    linear-gradient(-45deg, #e0e0e0 25%, transparent 25%),
                    linear-gradient(45deg, transparent 75%, #e0e0e0 75%),
                    linear-gradient(-45deg, transparent 75%, #e0e0e0 75%)
                  `,
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: '#ffffff'
                }}
              >
                {/* 原图画布（隐藏） */}
                <canvas
                  ref={canvasRef}
                  className="hidden"
                />
                {/* 显示画布 */}
                <canvas
                  ref={displayCanvasRef}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseLeave}
                  className="cursor-crosshair block"
                  style={{
                    maxWidth: '100%',
                    maxHeight: '70vh',
                    width: 'auto',
                    height: 'auto',
                    imageRendering: 'crisp-edges'
                  }}
                />
              </div>
            )}
          </div>

          {/* 底部操作栏 */}
          <div 
            className="flex items-center justify-center gap-3 p-4 border-t"
            style={{ 
              backgroundColor: 'var(--panel-bg)',
              borderColor: 'var(--border-color)'
            }}
          >
            <button
              type="button"
              onClick={handleApply}
              disabled={isProcessing || !hasImage}
              className="px-6 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              style={{ 
                backgroundColor: 'var(--accent-color)',
                color: '#ffffff'
              }}
            >
              {isProcessing ? '处理中...' : '生成结果'}
            </button>
          </div>
        </div>

        {/* 右侧结果预览 */}
        <div
          className="w-64 border-l p-4 flex flex-col"
          style={{
            backgroundColor: 'var(--panel-bg)',
            borderColor: 'var(--border-color)'
          }}
        >
          <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>结果预览</h3>
          {resultImage ? (
            <div className="flex-1 flex flex-col">
              <div
                className="border rounded-lg overflow-hidden flex items-center justify-center"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundImage: 'linear-gradient(45deg, #e0e0e0 25%, transparent 25%), linear-gradient(-45deg, #e0e0e0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e0e0e0 75%), linear-gradient(-45deg, transparent 75%, #e0e0e0 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: '#ffffff'
                }}
              >
                <img
                  src={resultImage}
                  alt="抠图结果"
                  className="w-full h-auto object-contain"
                />
              </div>
              <button
                onClick={handleDownload}
                className="w-full mt-3 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--accent-color)',
                  color: '#ffffff'
                }}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                下载 PNG
              </button>
            </div>
          ) : (
            <div
              className="h-40 flex items-center justify-center border rounded-lg"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-secondary)'
              }}
            >
              <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>点击"生成结果"查看</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
