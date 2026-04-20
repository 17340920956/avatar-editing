import { useState, useRef, useCallback, useEffect } from 'react'
import { useEditorStore } from '@/store/editorStore'

interface ManualCutoutProps {
  onClose: () => void
}

export function ManualCutout({ onClose }: ManualCutoutProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [mode, setMode] = useState<'keep' | 'remove'>('keep')
  const [brushSize, setBrushSize] = useState(20)
  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(null)
  const [maskCanvas, setMaskCanvas] = useState<HTMLCanvasElement | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  
  const layers = useEditorStore((state) => state.layers)
  const selectedId = useEditorStore((state) => state.selectedId)
  const updateLayer = useEditorStore((state) => state.updateLayer)
  
  // 获取选中的图片图层
  const selectedLayer = layers.find(l => l.id === selectedId && l.type === 'image')
  
  useEffect(() => {
    if (!selectedLayer?.image) return
    
    const img = selectedLayer.image
    setOriginalImage(img)
    
    // 初始化画布
    const canvas = canvasRef.current
    if (!canvas) return
    
    canvas.width = img.width
    canvas.height = img.height
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    // 绘制原图
    ctx.drawImage(img, 0, 0)
    
    // 初始化遮罩画布（用于存储用户的绘制区域）
    const mask = document.createElement('canvas')
    mask.width = img.width
    mask.height = img.height
    const maskCtx = mask.getContext('2d')
    if (maskCtx) {
      // 默认全部保留（白色表示保留，黑色表示删除）
      maskCtx.fillStyle = 'white'
      maskCtx.fillRect(0, 0, mask.width, mask.height)
    }
    setMaskCanvas(mask)
  }, [selectedLayer])
  
  // 绘制笔刷预览
  const drawBrushPreview = useCallback((x: number, y: number) => {
    const canvas = canvasRef.current
    if (!canvas || !originalImage) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    // 重绘原图
    ctx.drawImage(originalImage, 0, 0)
    
    // 绘制笔刷预览
    ctx.beginPath()
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2)
    ctx.strokeStyle = mode === 'keep' ? '#22c55e' : '#ef4444'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = mode === 'keep' ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)'
    ctx.fill()
  }, [originalImage, brushSize, mode])
  
  // 在遮罩上绘制
  const drawOnMask = useCallback((x: number, y: number) => {
    if (!maskCanvas) return
    
    const maskCtx = maskCanvas.getContext('2d')
    if (!maskCtx) return
    
    maskCtx.beginPath()
    maskCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2)
    maskCtx.fillStyle = mode === 'keep' ? 'white' : 'black'
    maskCtx.fill()
    
    // 更新预览
    updatePreview()
  }, [maskCanvas, brushSize, mode])
  
  // 更新预览
  const updatePreview = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !originalImage || !maskCanvas) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    // 绘制原图
    ctx.drawImage(originalImage, 0, 0)
    
    // 获取遮罩数据
    const maskCtx = maskCanvas.getContext('2d')
    if (!maskCtx) return
    
    const maskData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height)
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    
    // 应用遮罩
    for (let i = 0; i < maskData.data.length; i += 4) {
      const maskValue = maskData.data[i] // 使用红色通道作为遮罩值
      if (maskValue < 128) {
        // 黑色区域设为透明
        imageData.data[i + 3] = 0
      }
    }
    
    ctx.putImageData(imageData, 0, 0)
  }, [originalImage, maskCanvas])
  
  // 鼠标事件处理
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true)
    const canvas = canvasRef.current
    if (!canvas) return
    
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) * (canvas.width / rect.width)
    const y = (e.clientY - rect.top) * (canvas.height / rect.height)
    
    drawOnMask(x, y)
  }
  
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) * (canvas.width / rect.width)
    const y = (e.clientY - rect.top) * (canvas.height / rect.height)
    
    if (isDrawing) {
      drawOnMask(x, y)
    } else {
      drawBrushPreview(x, y)
    }
  }
  
  const handleMouseUp = () => {
    setIsDrawing(false)
  }
  
  const handleMouseLeave = () => {
    setIsDrawing(false)
    // 恢复显示
    if (originalImage && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d')
      if (ctx) {
        ctx.drawImage(originalImage, 0, 0)
        updatePreview()
      }
    }
  }
  
  // 应用抠图结果
  const handleApply = async () => {
    if (!canvasRef.current || !selectedLayer) return
    
    setIsProcessing(true)
    
    try {
      const canvas = canvasRef.current
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png')
      })
      
      if (!blob) throw new Error('Failed to export image')
      
      const url = URL.createObjectURL(blob)
      const img = new Image()
      img.onload = () => {
        updateLayer(selectedLayer.id, {
          src: url,
          image: img,
        })
        URL.revokeObjectURL(url)
        onClose()
      }
      img.src = url
    } catch (error) {
      console.error('Cutout failed:', error)
      alert('抠图失败')
    } finally {
      setIsProcessing(false)
    }
  }
  
  // 重置
  const handleReset = () => {
    if (!maskCanvas || !originalImage || !canvasRef.current) return
    
    const maskCtx = maskCanvas.getContext('2d')
    if (maskCtx) {
      maskCtx.fillStyle = 'white'
      maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height)
    }
    
    const ctx = canvasRef.current.getContext('2d')
    if (ctx) {
      ctx.drawImage(originalImage, 0, 0)
    }
  }
  
  if (!selectedLayer?.image) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 max-w-sm">
          <p className="text-gray-600">请先上传并选择一张图片</p>
          <button 
            onClick={onClose}
            className="mt-4 w-full py-2 bg-gray-100 rounded-lg hover:bg-gray-200"
          >
            关闭
          </button>
        </div>
      </div>
    )
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full mx-4 max-h-[90vh] flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">手动抠图</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        {/* 工具栏 */}
        <div className="flex items-center gap-4 p-4 border-b bg-gray-50">
          {/* 模式选择 */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">模式：</span>
            <button
              onClick={() => setMode('keep')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                mode === 'keep' 
                  ? 'bg-green-500 text-white' 
                  : 'bg-white border hover:bg-gray-50'
              }`}
            >
              保留
            </button>
            <button
              onClick={() => setMode('remove')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                mode === 'remove' 
                  ? 'bg-red-500 text-white' 
                  : 'bg-white border hover:bg-gray-50'
              }`}
            >
              擦除
            </button>
          </div>
          
          {/* 笔刷大小 */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">笔刷大小：</span>
            <input
              type="range"
              min="5"
              max="100"
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-24"
            />
            <span className="text-sm text-gray-500 w-8">{brushSize}</span>
          </div>
          
          {/* 重置按钮 */}
          <button
            onClick={handleReset}
            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-white border hover:bg-gray-50"
          >
            重置
          </button>
        </div>
        
        {/* 画布区域 */}
        <div className="flex-1 overflow-auto p-4 bg-gray-100 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            className="max-w-full max-h-[50vh] border shadow-lg cursor-crosshair"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
        
        {/* 底部按钮 */}
        <div className="flex items-center justify-end gap-3 p-4 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            取消
          </button>
          <button
            onClick={handleApply}
            disabled={isProcessing}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50"
          >
            {isProcessing ? '处理中...' : '应用'}
          </button>
        </div>
      </div>
    </div>
  )
}
