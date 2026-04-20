import { useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import type { DecodedFrame } from '@/types/gif'

export function GifStage() {
  const [frames, setFrames] = useState<DecodedFrame[]>([])
  const [_gifInfo, setGifInfo] = useState<{ width: number; height: number; frameCount: number } | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [currentFrame, setCurrentFrame] = useState(0)

  useEffect(() => {
    if (frames.length > 0 && canvasRef.current) {
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (ctx && frames[currentFrame]) {
        ctx.putImageData(frames[currentFrame].imageData, 0, 0)
      }
    }
  }, [frames, currentFrame])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    setIsProcessing(true)
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const buffer = reader.result as ArrayBuffer
        const blob = new Blob([buffer])
        const img = await createImageBitmap(blob)

        const canvas = new OffscreenCanvas(img.width, img.height)
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, img.width, img.height)

        setFrames([{
          imageData,
          delay: 100,
          disposalType: 2,
        }])
        setGifInfo({
          width: img.width,
          height: img.height,
          frameCount: 1,
        })
        setCurrentFrame(0)
      } catch (_error) {
        console.error('Failed to load image')
      } finally {
        setIsProcessing(false)
      }
    }
    reader.readAsArrayBuffer(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/gif': ['.gif'],
      'image/webp': ['.webp'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxFiles: 1,
  })

  const handleExportFrames = () => {
    frames.forEach((frame, index) => {
      const canvas = document.createElement('canvas')
      canvas.width = frame.imageData.width
      canvas.height = frame.imageData.height
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.putImageData(frame.imageData, 0, 0)
      canvas.toBlob((blob) => {
        if (!blob) return
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `帧_${String(index).padStart(4, '0')}.png`
        a.click()
        URL.revokeObjectURL(url)
      })
    })
  }

  if (isProcessing) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">处理中...</p>
      </div>
    )
  }

  if (frames.length === 0) {
    return (
      <div className="w-96">
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
            ${isDragActive ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-gray-400'}`}
        >
          <input {...getInputProps()} />
          <p className="text-sm text-gray-500">
            {isDragActive ? '拖放到这里' : '拖放或点击上传GIF'}
          </p>
          <p className="text-xs text-gray-400 mt-1">GIF, WebP, PNG, JPG</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="card p-4">
        <canvas
          ref={canvasRef}
          width={frames[0]?.imageData.width || 0}
          height={frames[0]?.imageData.height || 0}
          className="border bg-white"
        />
      </div>

      {frames.length > 1 && (
        <div className="flex gap-2 items-center">
          <button
            onClick={() => setCurrentFrame(Math.max(0, currentFrame - 1))}
            className="btn btn-secondary"
            disabled={currentFrame === 0}
          >
            ←
          </button>
          <span className="text-sm">
            帧 {currentFrame + 1} / {frames.length}
          </span>
          <button
            onClick={() => setCurrentFrame(Math.min(frames.length - 1, currentFrame + 1))}
            className="btn btn-secondary"
            disabled={currentFrame === frames.length - 1}
          >
            →
          </button>
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={handleExportFrames} className="btn btn-primary">
          导出帧 ({frames.length} 帧)
        </button>
      </div>
    </div>
  )
}
