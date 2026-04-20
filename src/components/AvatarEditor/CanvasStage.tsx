import { useRef, useEffect, useCallback, useMemo, useState } from 'react'
import { Stage, Layer as KonvaLayer, Rect, Group } from 'react-konva'
import { useDropzone } from 'react-dropzone'
import { useEditorStore } from '@/store/editorStore'
import { EditableImage } from './EditableImage'
import { FrameRenderer } from './FrameRenderer'
import { BadgeEditor } from './BadgeEditor'
import type { Layer } from '@/types/editor'

interface CanvasStageProps {
  zoom: number
  pan?: { x: number; y: number }
  isPanning?: boolean
}

/**
 * 头像编辑器画布组件 - PS风格设计
 * 画布填满整个中间区域，图片可在整个区域自由移动
 */
export function CanvasStage({ zoom, pan = { x: 0, y: 0 }, isPanning = false }: CanvasStageProps) {
  const stageRef = useRef<any>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerSize, setContainerSize] = useState({ width: 1000, height: 800 })
  
  // 从状态管理获取配置
  const canvas = useEditorStore((state) => state.canvas)
  const layers = useEditorStore((state) => state.layers)
  const selectedId = useEditorStore((state) => state.selectedId)
  const activeFrame = useEditorStore((state) => state.activeFrame)
  const theme = useEditorStore((state) => state.theme)
  
  // 操作方法
  const selectLayer = useEditorStore((state) => state.selectLayer)
  const updateLayer = useEditorStore((state) => state.updateLayer)
  const setImageLayer = useEditorStore((state) => state.setImageLayer)
  const setCanvas = useEditorStore((state) => state.setCanvas)

  // 检查是否有图片图层
  const hasImage = layers.some((l: Layer) => l.type === 'image')

  // 监听容器大小变化
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setContainerSize({ width: rect.width, height: rect.height })
      }
    }
    
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  // 文件上传处理
  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return
    
    const file = acceptedFiles[0]
    
    if (!file.type.startsWith('image/')) {
      alert('请上传图片文件')
      return
    }
    
    if (file.size > 10 * 1024 * 1024) {
      alert('图片大小不能超过 10MB')
      return
    }

    const reader = new FileReader()
    
    reader.onload = () => {
      const img = new globalThis.Image()
      
      img.onload = () => {
        const canvasSize = 640
        const clipSize = canvasSize * 0.7
        const scale = Math.max(clipSize / img.width, clipSize / img.height)
        const scaledWidth = img.width * scale
        const scaledHeight = img.height * scale
        const x = (canvasSize - scaledWidth) / 2
        const y = (canvasSize - scaledHeight) / 2
        
        const layer: Layer = {
          id: crypto.randomUUID(),
          type: 'image',
          x: x,
          y: y,
          width: img.width,
          height: img.height,
          rotation: 0,
          scaleX: scale,
          scaleY: scale,
          opacity: 1,
          visible: true,
          src: reader.result as string,
          image: img,
          zIndex: 0,
        }
        
        setImageLayer(layer)
        selectLayer(layer.id)
        setCanvas({ width: canvasSize, height: canvasSize, clipType: 'circle' })
      }
      
      img.onerror = () => alert('图片加载失败')
      img.src = reader.result as string
    }
    
    reader.onerror = () => alert('文件读取失败')
    reader.readAsDataURL(file)
  }, [setImageLayer, selectLayer, setCanvas])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif'] },
    maxFiles: 1,
    multiple: false,
  })

  // 导出画布
  const handleExport = useCallback(async (format: string = 'png', mimeType: string = 'image/png') => {
    console.log('Export started:', format, mimeType)
    
    if (!stageRef.current) {
      console.error('Stage ref is null')
      alert('画布未准备好，请稍后再试')
      return
    }
    
    // 检查是否有图片
    const hasImage = layers.some((l: Layer) => l.type === 'image')
    if (!hasImage) {
      alert('请先上传图片')
      return
    }
    
    try {
      // 获取当前 Stage 尺寸
      const currentStageWidth = Math.max(containerSize.width, EXPORT_SIZE)
      const currentStageHeight = Math.max(containerSize.height, EXPORT_SIZE)
      
      console.log('Stage size:', currentStageWidth, currentStageHeight)
      console.log('Export size:', EXPORT_SIZE)
      
      // 计算偏移量
      const offsetX = (currentStageWidth - EXPORT_SIZE) / 2
      const offsetY = (currentStageHeight - EXPORT_SIZE) / 2
      
      console.log('Offset:', offsetX, offsetY)
      console.log('Creating canvas for export...')
      
      // 创建一个新的 canvas 用于导出
      const exportCanvas = document.createElement('canvas')
      exportCanvas.width = EXPORT_SIZE * 2  // 2x for high DPI
      exportCanvas.height = EXPORT_SIZE * 2
      const exportCtx = exportCanvas.getContext('2d')
      if (!exportCtx) {
        throw new Error('Failed to get canvas context')
      }
      
      // 获取原 Stage 的 canvas
      const stageCanvas = stageRef.current.toCanvas({
        pixelRatio: 2,
      })
      
      console.log('Stage canvas size:', stageCanvas.width, stageCanvas.height)
      
      // 绘制裁剪区域到导出 canvas
      exportCtx.drawImage(
        stageCanvas,
        offsetX * 2, offsetY * 2, EXPORT_SIZE * 2, EXPORT_SIZE * 2,  // 源区域
        0, 0, EXPORT_SIZE * 2, EXPORT_SIZE * 2  // 目标区域
      )
      
      console.log('Canvas drawn, converting to blob...')
      
      // 转换为 blob
      const blob = await new Promise<Blob>((resolve, reject) => {
        exportCanvas.toBlob((b) => {
          if (b) {
            console.log('Blob created:', b.size)
            resolve(b)
          } else {
            reject(new Error('Failed to create blob'))
          }
        }, mimeType, 1)
      })
      
      console.log('Blob received, creating download...')
      
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `avatar_${Date.now()}.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      
      console.log('Download triggered successfully')
    } catch (error) {
      console.error('Export failed:', error)
      alert('导出失败，请重试')
    }
  }, [containerSize.width, containerSize.height, layers])

  // 键盘事件
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        useEditorStore.getState().undo()
      }
      else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault()
        useEditorStore.getState().redo()
      }
      else if (e.key === 'Escape') {
        selectLayer(null)
      }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        useEditorStore.getState().removeLayer(selectedId)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedId, selectLayer])

  // 监听导出事件
  useEffect(() => {
    const handleExportEvent = (event: CustomEvent) => {
      const { format, mimeType } = event.detail || { format: 'png', mimeType: 'image/png' }
      handleExport(format, mimeType)
    }
    window.addEventListener('avatar-export', handleExportEvent as EventListener)
    return () => window.removeEventListener('avatar-export', handleExportEvent as EventListener)
  }, [handleExport])

  // 处理画布点击
  const handleStageClick = useCallback((e: any) => {
    if (e.target === e.target.getStage()) {
      selectLayer(null)
    }
  }, [selectLayer])

  // 排序后的图层
  const sortedLayers = useMemo(() => {
    return layers
      .filter((l: Layer) => l.visible)
      .sort((a: Layer, b: Layer) => a.zIndex - b.zIndex)
  }, [layers])

  const badgeLayers = useMemo(() => sortedLayers.filter((l: Layer) => l.type === 'badge'), [sortedLayers])
  const normalLayers = useMemo(() => sortedLayers.filter((l: Layer) => l.type !== 'badge'), [sortedLayers])

  // 根据主题获取画板背景色
  const getCanvasBgColor = () => {
    switch (theme.mode) {
      case 'dark': return '#2a2a2a'
      case 'eyeCare': return '#f5f0e1'
      default: return '#ffffff'
    }
  }

  // 头像虚线框尺寸（固定448x448，即640的70%）
  const CLIP_SIZE = 448
  
  // 计算缩放比例
  const zoomScale = zoom / 100

  // 导出区域尺寸（固定640x640）
  const EXPORT_SIZE = 640

  // 纯白背景样式
  const canvasBgStyle = {
    backgroundColor: '#ffffff',
  }

  // Stage 尺寸使用容器大小，让图片可以在整个区域移动
  const stageWidth = Math.max(containerSize.width, EXPORT_SIZE)
  const stageHeight = Math.max(containerSize.height, EXPORT_SIZE)

  return (
    <div 
      ref={containerRef}
      className="absolute inset-0 overflow-hidden"
      style={canvasBgStyle}
    >
      {/* 画布内容容器 - 可以平移 */}
      <div
        className="absolute"
        style={{
          left: '50%',
          top: '50%',
          width: stageWidth,
          height: stageHeight,
          transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))`,
          transition: isPanning ? 'none' : 'transform 0.1s ease-out'
        }}
      >

        
        {!hasImage ? (
          // 上传区域 - 居中显示在导出区域内
          <div
            {...getRootProps()}
            className="absolute cursor-pointer transition-all duration-200 hover:scale-105"
            style={{
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: 300,
              height: 300,
              border: `2px dashed ${isDragActive ? 'var(--accent-color)' : 'var(--border-color)'}`,
              borderRadius: 16,
              backgroundColor: isDragActive ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <input {...getInputProps()} />
            <svg className="w-16 h-16 mb-4" style={{ color: 'var(--text-tertiary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-lg font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
              {isDragActive ? '松开以上传' : '点击或拖拽上传'}
            </p>
            <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>支持 PNG, JPG, WebP</p>
          </div>
        ) : (
          // 画布内容 - 使用整个容器大小
          <div
            className="absolute inset-0"
            style={{
              overflow: 'visible'
            }}
          >
            {/* Konva Stage - 使用整个容器大小，图片可以在整个区域移动 */}
            <Stage
              ref={stageRef}
              width={stageWidth}
              height={stageHeight}
              onClick={handleStageClick}
              onTap={handleStageClick}
            >
              {/* 背景图层 - 只在640x640区域内显示白色背景 */}
              <KonvaLayer>
                <Rect
                  x={(stageWidth - EXPORT_SIZE) / 2}
                  y={(stageHeight - EXPORT_SIZE) / 2}
                  width={EXPORT_SIZE}
                  height={EXPORT_SIZE}
                  fill="#ffffff"
                />
              </KonvaLayer>
              
              {/* 可编辑图层 - 图片可以在整个Stage区域内移动 */}
              <KonvaLayer>
                {normalLayers.map((layer: Layer) => (
                  <EditableImage
                    key={layer.id}
                    layer={{
                      ...layer,
                      // 调整坐标，使图片相对于整个Stage定位
                      x: layer.x + (stageWidth - EXPORT_SIZE) / 2,
                      y: layer.y + (stageHeight - EXPORT_SIZE) / 2,
                      scaleX: layer.scaleX * zoomScale,
                      scaleY: layer.scaleY * zoomScale,
                    }}
                    isSelected={layer.id === selectedId}
                    onSelect={() => selectLayer(layer.id)}
                    onChange={(updates) => {
                      // 将坐标转换回相对于640x640导出区域的坐标
                      const newUpdates: Partial<Layer> = { ...updates }
                      if (updates.x !== undefined) {
                        newUpdates.x = updates.x - (stageWidth - EXPORT_SIZE) / 2
                      }
                      if (updates.y !== undefined) {
                        newUpdates.y = updates.y - (stageHeight - EXPORT_SIZE) / 2
                      }
                      if (updates.scaleX !== undefined) {
                        newUpdates.scaleX = updates.scaleX / zoomScale
                      }
                      if (updates.scaleY !== undefined) {
                        newUpdates.scaleY = updates.scaleY / zoomScale
                      }
                      updateLayer(layer.id, newUpdates)
                    }}
                  />
                ))}
              </KonvaLayer>

              {/* 边框图层 */}
              {activeFrame && (
                <KonvaLayer>
                  <Group x={(stageWidth - EXPORT_SIZE) / 2} y={(stageHeight - EXPORT_SIZE) / 2}>
                    <FrameRenderer
                      frame={activeFrame}
                      canvasWidth={EXPORT_SIZE}
                      canvasHeight={EXPORT_SIZE}
                    />
                  </Group>
                </KonvaLayer>
              )}

              {/* 角标图层 */}
              <KonvaLayer>
                {badgeLayers.map((layer: Layer) => (
                  <BadgeEditor
                    key={layer.id}
                    layer={{
                      ...layer,
                      x: layer.x + (stageWidth - EXPORT_SIZE) / 2,
                      y: layer.y + (stageHeight - EXPORT_SIZE) / 2,
                    }}
                    isSelected={layer.id === selectedId}
                    onSelect={() => selectLayer(layer.id)}
                    onChange={(updates) => {
                      const newUpdates: Partial<Layer> = { ...updates }
                      if (updates.x !== undefined) {
                        newUpdates.x = updates.x - (stageWidth - EXPORT_SIZE) / 2
                      }
                      if (updates.y !== undefined) {
                        newUpdates.y = updates.y - (stageHeight - EXPORT_SIZE) / 2
                      }
                      updateLayer(layer.id, newUpdates)
                    }}
                  />
                ))}
              </KonvaLayer>
            </Stage>
            
            {/* 头像虚线框 - 固定大小，始终显示在导出区域中心 */}
            {canvas.clipType !== 'none' && (
              <div
                className="absolute pointer-events-none"
                style={{
                  left: '50%',
                  top: '50%',
                  width: CLIP_SIZE,
                  height: CLIP_SIZE,
                  transform: 'translate(-50%, -50%)',
                  border: '2px dashed #3b82f6',
                  borderRadius: canvas.clipType === 'circle' ? '50%' : canvas.clipType === 'rounded' ? '20px' : '0',
                  opacity: 0.8,
                  boxSizing: 'border-box'
                }}
              />
            )}
            
            {/* 方形角标 */}
            {canvas.clipType === 'none' && (
              <>
                <div className="absolute pointer-events-none" style={{ left: (stageWidth - CLIP_SIZE) / 2, top: (stageHeight - CLIP_SIZE) / 2, width: 15, height: 3, backgroundColor: '#3b82f6' }} />
                <div className="absolute pointer-events-none" style={{ left: (stageWidth - CLIP_SIZE) / 2, top: (stageHeight - CLIP_SIZE) / 2, width: 3, height: 15, backgroundColor: '#3b82f6' }} />
                <div className="absolute pointer-events-none" style={{ left: (stageWidth + CLIP_SIZE) / 2 - 15, top: (stageHeight - CLIP_SIZE) / 2, width: 15, height: 3, backgroundColor: '#3b82f6' }} />
                <div className="absolute pointer-events-none" style={{ left: (stageWidth + CLIP_SIZE) / 2 - 3, top: (stageHeight - CLIP_SIZE) / 2, width: 3, height: 15, backgroundColor: '#3b82f6' }} />
                <div className="absolute pointer-events-none" style={{ left: (stageWidth - CLIP_SIZE) / 2, top: (stageHeight + CLIP_SIZE) / 2 - 3, width: 15, height: 3, backgroundColor: '#3b82f6' }} />
                <div className="absolute pointer-events-none" style={{ left: (stageWidth - CLIP_SIZE) / 2, top: (stageHeight + CLIP_SIZE) / 2 - 15, width: 3, height: 15, backgroundColor: '#3b82f6' }} />
                <div className="absolute pointer-events-none" style={{ left: (stageWidth + CLIP_SIZE) / 2 - 15, top: (stageHeight + CLIP_SIZE) / 2 - 3, width: 15, height: 3, backgroundColor: '#3b82f6' }} />
                <div className="absolute pointer-events-none" style={{ left: (stageWidth + CLIP_SIZE) / 2 - 3, top: (stageHeight + CLIP_SIZE) / 2 - 15, width: 3, height: 15, backgroundColor: '#3b82f6' }} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
