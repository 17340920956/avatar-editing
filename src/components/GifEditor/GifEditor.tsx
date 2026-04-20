import { useState, useRef, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { useEditorStore } from '@/store/editorStore'
import { GifFramePanel } from './GifFramePanel'
import { GifToolbar } from './GifToolbar'
import { GifPropertiesPanel } from './GifPropertiesPanel'
import { ResizablePanel } from '../Layout/ResizablePanel'

export interface GifFrame {
  id: string
  imageData: ImageData
  delay: number
  src?: string
}

export type ExportFormat = 'gif' | 'webp' | 'png' | 'jpg' | 'mp4'

/**
 * GIF 编辑器主组件
 * 左侧工具栏 + 中间画布(含右侧属性) + 底部帧序列
 */
export function GifEditor() {
  const [frames, setFrames] = useState<GifFrame[]>([])
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0)
  const [fps, setFps] = useState(10)
  const [loop, setLoop] = useState(true)
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const theme = useEditorStore((state) => state.theme)

  const selectedFrame = frames.find(f => f.id === selectedFrameId)

  // 播放动画
  useEffect(() => {
    if (isPlaying && frames.length > 1) {
      const play = () => {
        setCurrentFrameIndex(prev => {
          const next = prev + 1
          if (next >= frames.length) {
            return loop ? 0 : prev
          }
          return next
        })
        animationRef.current = setTimeout(play, 1000 / fps)
      }
      animationRef.current = setTimeout(play, 1000 / fps)

      return () => {
        if (animationRef.current) {
          clearTimeout(animationRef.current)
        }
      }
    }
  }, [isPlaying, frames.length, fps, loop])

  // 渲染当前帧
  useEffect(() => {
    if (canvasRef.current && frames[currentFrameIndex]) {
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.putImageData(frames[currentFrameIndex].imageData, 0, 0)
      }
    }
  }, [frames, currentFrameIndex])

  // 处理文件上传
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return

    setIsProcessing(true)
    setUploadProgress(`正在处理 0/${acceptedFiles.length} 个文件...`)

    try {
      for (let i = 0; i < acceptedFiles.length; i++) {
        const file = acceptedFiles[i]
        setUploadProgress(`正在处理 ${i + 1}/${acceptedFiles.length}: ${file.name}`)

        if (file.type === 'image/gif') {
          await parseGif(file)
        } else {
          await addImageAsFrame(file)
        }
      }
    } catch (error) {
      console.error('Failed to process file:', error)
      alert('处理文件失败: ' + (error as Error).message)
    } finally {
      setIsProcessing(false)
      setUploadProgress(null)
    }
  }, [])

  // 解析 GIF 文件
  const parseGif = async (file: File): Promise<void> => {
    return new Promise(async (resolve, reject) => {
      try {
        const arrayBuffer = await file.arrayBuffer()
        const uint8Array = new Uint8Array(arrayBuffer)

        const gifuct = await import('gifuct-js')
        const gif = gifuct.parseGIF(uint8Array)

        if (!gif.frames || gif.frames.length === 0) {
          reject(new Error('GIF 文件没有帧数据'))
          return
        }

        const frameData = gifuct.decompressFrames(gif, true)

        if (!frameData || frameData.length === 0) {
          reject(new Error('无法解压 GIF 帧'))
          return
        }

        const newFrames: GifFrame[] = []
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')

        if (!ctx) {
          reject(new Error('无法创建 canvas 上下文'))
          return
        }

        const gifWidth = gif.lsd?.width || frameData[0]?.dims?.width || 300
        const gifHeight = gif.lsd?.height || frameData[0]?.dims?.height || 300

        canvas.width = gifWidth
        canvas.height = gifHeight

        let previousImageData: ImageData | null = null

        for (let i = 0; i < frameData.length; i++) {
          const frame = frameData[i]

          if (i > 0 && frameData[i-1].disposalType === 2) {
            ctx.clearRect(0, 0, canvas.width, canvas.height)
          } else if (i > 0 && frameData[i-1].disposalType === 3 && previousImageData) {
            ctx.putImageData(previousImageData, 0, 0)
          }

          if (frame.disposalType === 3) {
            previousImageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
          }

          const frameCanvas = document.createElement('canvas')
          frameCanvas.width = frame.dims.width
          frameCanvas.height = frame.dims.height
          const frameCtx = frameCanvas.getContext('2d')

          if (frameCtx && frame.patch) {
            const frameImageData = frameCtx.createImageData(frame.dims.width, frame.dims.height)
            frameImageData.data.set(frame.patch)
            frameCtx.putImageData(frameImageData, 0, 0)
            ctx.drawImage(frameCanvas, frame.dims.left, frame.dims.top)
          }

          const fullImageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

          newFrames.push({
            id: crypto.randomUUID(),
            imageData: fullImageData,
            delay: frame.delay || 100,
          })
        }

        setFrames(prev => [...prev, ...newFrames])
        if (newFrames.length > 0 && !selectedFrameId) {
          setSelectedFrameId(newFrames[0].id)
        }

        resolve()
      } catch (error) {
        reject(error)
      }
    })
  }

  // 添加图片为帧
  const addImageAsFrame = async (file: File): Promise<void> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxSize = 512
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1)
        canvas.width = img.width * scale
        canvas.height = img.height * scale

        const ctx = canvas.getContext('2d')!
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const newFrame: GifFrame = {
          id: crypto.randomUUID(),
          imageData,
          delay: 100,
          src: URL.createObjectURL(file),
        }

        setFrames(prev => [...prev, newFrame])
        if (!selectedFrameId) {
          setSelectedFrameId(newFrame.id)
        }
        resolve()
      }
      img.onerror = () => reject(new Error('图片加载失败'))
      img.src = URL.createObjectURL(file)
    })
  }

  // 删除帧
  const deleteFrame = (id: string) => {
    setFrames(prev => prev.filter(f => f.id !== id))
    if (selectedFrameId === id) {
      setSelectedFrameId(null)
    }
  }

  // 复制帧
  const duplicateFrame = (id: string) => {
    const frame = frames.find(f => f.id === id)
    if (!frame) return

    const canvas = document.createElement('canvas')
    canvas.width = frame.imageData.width
    canvas.height = frame.imageData.height
    const ctx = canvas.getContext('2d')!
    ctx.putImageData(frame.imageData, 0, 0)

    const newFrame: GifFrame = {
      id: crypto.randomUUID(),
      imageData: ctx.getImageData(0, 0, canvas.width, canvas.height),
      delay: frame.delay,
    }

    const index = frames.findIndex(f => f.id === id)
    setFrames(prev => [
      ...prev.slice(0, index + 1),
      newFrame,
      ...prev.slice(index + 1),
    ])
  }

  // 调整帧顺序
  const reorderFrames = (fromIndex: number, toIndex: number) => {
    setFrames(prev => {
      const newFrames = [...prev]
      const [removed] = newFrames.splice(fromIndex, 1)
      newFrames.splice(toIndex, 0, removed)
      return newFrames
    })
  }

  // 更新帧延迟
  const updateFrameDelay = (id: string, delay: number) => {
    setFrames(prev => prev.map(f =>
      f.id === id ? { ...f, delay: Math.max(10, delay) } : f
    ))
  }

  // 清空所有帧
  const clearFrames = () => {
    if (confirm('确定要清空所有帧吗？')) {
      setFrames([])
      setSelectedFrameId(null)
      setCurrentFrameIndex(0)
      setIsPlaying(false)
    }
  }

  // 导出为 GIF
  const exportGif = async () => {
    if (frames.length === 0) return

    setIsProcessing(true)
    try {
      const gifshot = await import('gifshot')
      const images: string[] = []

      for (const frame of frames) {
        const canvas = document.createElement('canvas')
        canvas.width = frame.imageData.width
        canvas.height = frame.imageData.height
        const ctx = canvas.getContext('2d')!
        ctx.putImageData(frame.imageData, 0, 0)
        images.push(canvas.toDataURL())
      }

      gifshot.createGIF({
        images,
        gifWidth: frames[0].imageData.width,
        gifHeight: frames[0].imageData.height,
        interval: 1 / fps,
        loop,
      }, (obj: { image: string; error: boolean }) => {
        if (!obj.error) {
          const a = document.createElement('a')
          a.href = obj.image
          a.download = `animation_${Date.now()}.gif`
          a.click()
        }
        setIsProcessing(false)
      })
    } catch (error) {
      console.error('Export failed:', error)
      setIsProcessing(false)
    }
  }

  // 导出为 WebP
  const exportWebp = async () => {
    if (frames.length === 0) return

    const canvas = document.createElement('canvas')
    canvas.width = frames[0].imageData.width
    canvas.height = frames[0].imageData.height
    const ctx = canvas.getContext('2d')!
    ctx.putImageData(frames[0].imageData, 0, 0)

    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `frame_${Date.now()}.webp`
        a.click()
        URL.revokeObjectURL(url)
      }
    }, 'image/webp')
  }

  // 导出所有帧为 PNG
  const exportAllFrames = () => {
    frames.forEach((frame, index) => {
      const canvas = document.createElement('canvas')
      canvas.width = frame.imageData.width
      canvas.height = frame.imageData.height
      const ctx = canvas.getContext('2d')!
      ctx.putImageData(frame.imageData, 0, 0)

      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `frame_${String(index + 1).padStart(3, '0')}.png`
          a.click()
          URL.revokeObjectURL(url)
        }
      })
    })
  }

  // 主上传 dropzone - 用于画布区域
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      'image/gif': ['.gif'],
      'image/webp': ['.webp'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxFiles: 10,
    noClick: frames.length > 0,
  })

  // 渲染空状态画布
  const renderEmptyCanvas = () => (
    <div
      {...getRootProps()}
      className="flex flex-col items-center justify-center w-full h-full min-h-[400px] border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-300 hover:scale-105"
      style={{
        borderColor: isDragActive ? 'var(--accent-color)' : 'var(--border-color)',
        backgroundColor: isDragActive ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
      }}
    >
      <input {...getInputProps()} />
      <div className="w-20 h-20 mx-auto mb-4 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
        {/* Lucide image 图标 */}
        <svg className="w-10 h-10" style={{ color: 'var(--accent-color)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
      </div>
      <p className="text-lg font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
        {isDragActive ? '松开以上传' : '拖放或点击上传'}
      </p>
      <p className="text-sm mb-1" style={{ color: 'var(--text-tertiary)' }}>
        支持 GIF、WebP、PNG、JPG 格式
      </p>
      <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
        可一次性上传多张图片作为帧
      </p>
    </div>
  )

  // 渲染有帧时的画布
  const renderCanvas = () => (
    <div
      {...getRootProps()}
      className="flex items-center justify-center w-full h-full min-h-[400px] rounded-2xl transition-all duration-200"
      style={{
        backgroundColor: isDragActive ? 'rgba(59, 130, 246, 0.1)' : 'var(--canvas-bg)',
        border: isDragActive ? '2px dashed var(--accent-color)' : '2px dashed transparent',
      }}
    >
      <input {...getInputProps()} />
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={frames[0]?.imageData.width || 300}
          height={frames[0]?.imageData.height || 300}
          className="rounded-lg shadow-2xl max-w-full max-h-[50vh]"
          style={{
            backgroundColor: theme.mode === 'dark' ? '#1a1a1a' :
                            theme.mode === 'eyeCare' ? '#faf6ed' : '#ffffff',
          }}
        />

        {/* 帧信息覆盖层 */}
        <div className="absolute bottom-4 left-4 px-3 py-1.5 rounded-lg text-sm font-medium"
          style={{
            backgroundColor: 'rgba(0,0,0,0.7)',
            color: '#ffffff'
          }}
        >
          帧 {currentFrameIndex + 1} / {frames.length}
          {isPlaying && ' ▶'}
        </div>

        {/* 拖放提示 */}
        {isDragActive && (
          <div className="absolute inset-0 flex items-center justify-center bg-blue-500/20 rounded-lg">
            <p className="text-blue-600 font-medium">松开以添加帧</p>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* 左侧工具栏 */}
      <ResizablePanel
        position="left"
        title="工具"
        defaultWidth={200}
        minWidth={180}
        maxWidth={280}
      >
        <GifToolbar
          frames={frames}
          onAddFrame={addImageAsFrame}
          onExportGif={exportGif}
          onExportWebp={exportWebp}
          onExportFrames={exportAllFrames}
          onClearFrames={clearFrames}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying(!isPlaying)}
          fps={fps}
          onFpsChange={setFps}
          loop={loop}
          onLoopChange={setLoop}
          isProcessing={isProcessing}
          uploadProgress={uploadProgress}
          onOpenFileDialog={open}
        />
      </ResizablePanel>

      {/* 中间区域：画布 + 属性面板(在同一行) + 底部帧序列 */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* 上半部分：画布 + 属性面板 */}
        <div className="flex-1 flex min-h-0">
          {/* 画布区域 */}
          <div className="flex-1 p-4 overflow-auto">
            {frames.length === 0 ? renderEmptyCanvas() : renderCanvas()}
          </div>

          {/* 右侧属性面板 - 只在有帧时显示 */}
          {frames.length > 0 && (
            <ResizablePanel
              position="right"
              title="属性"
              defaultWidth={240}
              minWidth={200}
              maxWidth={320}
            >
              <GifPropertiesPanel
                selectedFrame={selectedFrame}
                frames={frames}
                onUpdateDelay={updateFrameDelay}
              />
            </ResizablePanel>
          )}
        </div>

        {/* 底部帧预览 */}
        <ResizablePanel
          position="bottom"
          title="帧序列"
          defaultHeight={220}
          minHeight={180}
          maxHeight={350}
        >
          <GifFramePanel
            frames={frames}
            selectedFrameId={selectedFrameId}
            currentFrameIndex={currentFrameIndex}
            onSelectFrame={(id, index) => {
              setSelectedFrameId(id)
              setCurrentFrameIndex(index)
            }}
            onDeleteFrame={deleteFrame}
            onDuplicateFrame={duplicateFrame}
            onReorderFrames={reorderFrames}
            onUpdateDelay={updateFrameDelay}
          />
        </ResizablePanel>
      </div>
    </div>
  )
}
