import { useRef, useEffect, useState } from 'react'
import type { GifFrame } from './GifEditor'

interface GifFramePanelProps {
  frames: GifFrame[]
  selectedFrameId: string | null
  currentFrameIndex: number
  onSelectFrame: (id: string, index: number) => void
  onDeleteFrame: (id: string) => void
  onDuplicateFrame: (id: string) => void
  onReorderFrames: (fromIndex: number, toIndex: number) => void
  onUpdateDelay: (id: string, delay: number) => void
}

export function GifFramePanel({
  frames,
  selectedFrameId,
  currentFrameIndex,
  onSelectFrame,
  onDeleteFrame,
  onDuplicateFrame,
  onReorderFrames,
  onUpdateDelay,
}: GifFramePanelProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)

  // 滚动到当前帧
  useEffect(() => {
    if (containerRef.current) {
      const frameElements = containerRef.current.querySelectorAll('[data-frame-index]')
      const frameElement = frameElements[currentFrameIndex] as HTMLElement
      if (frameElement) {
        frameElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }
  }, [currentFrameIndex])

  // 下载选中的帧
  const downloadFrame = (frame: GifFrame, index: number) => {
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
    }, 'image/png')
  }

  return (
    <div
      className="p-4 h-full flex flex-col"
      style={{
        backgroundColor: 'var(--panel-bg)',
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
          帧序列 ({frames.length} 帧)
        </h3>
        <div className="flex items-center gap-2">
          {/* 下载选中帧按钮 */}
          {selectedFrameId && (
            <button
              onClick={() => {
                const frame = frames.find(f => f.id === selectedFrameId)
                const index = frames.findIndex(f => f.id === selectedFrameId)
                if (frame) downloadFrame(frame, index)
              }}
              className="px-3 py-1.5 text-xs rounded-lg flex items-center gap-1.5 transition-all duration-200 hover:opacity-80"
              style={{
                backgroundColor: 'var(--accent-color)',
                color: '#ffffff',
              }}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              下载选中帧
            </button>
          )}
          <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
            拖拽调整顺序
          </p>
        </div>
      </div>

      <div
        ref={containerRef}
        className="grid grid-cols-12 gap-2 overflow-y-auto pr-2 flex-1"
        style={{
          scrollbarWidth: 'thin',
        }}
      >
        {frames.map((frame, index) => {
          const isSelected = frame.id === selectedFrameId
          const isCurrent = index === currentFrameIndex

          return (
            <div
              key={frame.id}
              data-frame-index={index}
              draggable
              onDragStart={() => setDraggedIndex(index)}
              onDragOver={(e) => {
                e.preventDefault()
                if (draggedIndex !== null && draggedIndex !== index) {
                  onReorderFrames(draggedIndex, index)
                  setDraggedIndex(index)
                }
              }}
              onDragEnd={() => setDraggedIndex(null)}
              onClick={() => onSelectFrame(frame.id, index)}
              className="relative group cursor-pointer"
            >
              {/* 帧缩略图 - 展示时缩小40% */}
              <div
                className="w-full aspect-square rounded-lg border-2 overflow-hidden transition-all duration-200 flex items-center justify-center"
                style={{
                  borderColor: isSelected
                    ? 'var(--accent-color)'
                    : isCurrent
                    ? 'var(--text-tertiary)'
                    : 'var(--border-color)',
                  backgroundColor: isSelected
                    ? 'rgba(59, 130, 246, 0.1)'
                    : 'var(--bg-secondary)',
                  opacity: draggedIndex === index ? 0.5 : 1,
                }}
              >
                <ScaledFrameThumbnail frame={frame} scale={0.6} />
              </div>

              {/* 帧编号 */}
              <div
                className="absolute -top-1 -left-1 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
                style={{
                  backgroundColor: isCurrent ? 'var(--accent-color)' : 'var(--bg-tertiary)',
                  color: isCurrent ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {index + 1}
              </div>

              {/* 延迟时间 */}
              <div className="mt-1">
                <input
                  type="number"
                  min="10"
                  max="10000"
                  step="10"
                  value={frame.delay}
                  onChange={(e) => onUpdateDelay(frame.id, Number(e.target.value))}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full px-1 py-0.5 text-xs text-center rounded border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {/* 操作按钮 */}
              <div className="absolute -top-1 -right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                {/* 下载按钮 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    downloadFrame(frame, index)
                  }}
                  className="w-4 h-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: '#10b981', color: '#ffffff' }}
                  title="下载此帧"
                >
                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onDuplicateFrame(frame.id)
                  }}
                  className="w-4 h-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent-color)', color: '#ffffff' }}
                  title="复制"
                >
                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteFrame(frame.id)
                  }}
                  className="w-4 h-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: '#ef4444', color: '#ffffff' }}
                  title="删除"
                >
                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// 帧缩略图组件 - 原始大小
function FrameThumbnail({ frame }: { frame: GifFrame }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (canvasRef.current) {
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (ctx) {
        canvas.width = frame.imageData.width
        canvas.height = frame.imageData.height
        ctx.putImageData(frame.imageData, 0, 0)
      }
    }
  }, [frame])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-cover"
    />
  )
}

// 缩放后的帧缩略图组件 - 用于展示
function ScaledFrameThumbnail({ frame, scale }: { frame: GifFrame; scale: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (canvasRef.current) {
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (ctx) {
        // 创建临时 canvas 来绘制原图
        const tempCanvas = document.createElement('canvas')
        tempCanvas.width = frame.imageData.width
        tempCanvas.height = frame.imageData.height
        const tempCtx = tempCanvas.getContext('2d')!
        tempCtx.putImageData(frame.imageData, 0, 0)

        // 设置缩放后的尺寸
        canvas.width = frame.imageData.width * scale
        canvas.height = frame.imageData.height * scale

        // 使用 drawImage 进行缩放
        ctx.drawImage(tempCanvas, 0, 0, canvas.width, canvas.height)
      }
    }
  }, [frame, scale])

  return (
    <canvas
      ref={canvasRef}
      className="max-w-full max-h-full object-contain"
    />
  )
}
