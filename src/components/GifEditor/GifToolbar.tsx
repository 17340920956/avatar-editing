import { useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import type { GifFrame } from './GifEditor'

interface GifToolbarProps {
  frames: GifFrame[]
  onAddFrame: (file: File) => Promise<void>
  onExportGif: () => void
  onExportWebp: () => void
  onExportFrames: () => void
  onClearFrames: () => void
  isPlaying: boolean
  onTogglePlay: () => void
  fps: number
  onFpsChange: (fps: number) => void
  loop: boolean
  onLoopChange: (loop: boolean) => void
  isProcessing?: boolean
  uploadProgress?: string | null
  onOpenFileDialog?: () => void
}

export function GifToolbar({
  frames,
  onAddFrame,
  onExportGif,
  onExportWebp,
  onExportFrames,
  onClearFrames,
  isPlaying,
  onTogglePlay,
  fps,
  onFpsChange,
  loop,
  onLoopChange,
  isProcessing,
  uploadProgress,
  onOpenFileDialog,
}: GifToolbarProps) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: useCallback(async (acceptedFiles: File[]) => {
      for (const file of acceptedFiles) {
        await onAddFrame(file)
      }
    }, [onAddFrame]),
    accept: {
      'image/webp': ['.webp'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxFiles: 10,
  })

  return (
    <div
      className="w-full h-full flex flex-col overflow-auto"
      style={{
        backgroundColor: 'var(--panel-bg)',
      }}
    >
      {/* 上传 GIF 按钮 - 始终显示 */}
      <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
        <button
          onClick={onOpenFileDialog}
          disabled={isProcessing}
          className="w-full py-2.5 rounded-xl font-medium transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2"
          style={{
            backgroundColor: 'var(--accent-color)',
            color: '#ffffff',
          }}
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <span className="text-sm">处理中...</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <span className="text-sm">上传</span>
            </>
          )}
        </button>
        {uploadProgress && (
          <p className="text-xs text-center mt-2" style={{ color: 'var(--text-secondary)' }}>
            {uploadProgress}
          </p>
        )}
      </div>

      {/* 播放控制 */}
      <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
        {/* 播放/暂停按钮 */}
        <button
          onClick={onTogglePlay}
          disabled={frames.length < 2}
          className="w-full py-2 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 mb-3 flex items-center justify-center gap-1"
          style={{
            backgroundColor: isPlaying ? 'var(--accent-color)' : 'var(--bg-tertiary)',
            color: isPlaying ? '#ffffff' : 'var(--text-primary)',
          }}
        >
          {isPlaying ? (
            <>
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
              </svg>
              <span className="text-xs">暂停</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
              <span className="text-xs">播放</span>
            </>
          )}
        </button>

        {/* FPS 控制 */}
        <div className="mb-3">
          <div className="flex justify-between mb-1">
            <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              帧率
            </label>
            <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {fps} FPS
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="60"
            value={fps}
            onChange={(e) => onFpsChange(Number(e.target.value))}
            className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-tertiary)',
              accentColor: 'var(--accent-color)',
            }}
          />
        </div>

        {/* 循环播放 */}
        <div className="flex items-center justify-between">
          <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            循环播放
          </label>
          <button
            onClick={() => onLoopChange(!loop)}
            className="relative inline-flex items-center cursor-pointer"
          >
            <div
              className="w-9 h-5 rounded-full transition-colors"
              style={{
                backgroundColor: loop ? 'var(--accent-color)' : 'var(--bg-tertiary)',
              }}
            >
              <div
                className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                style={{
                  transform: loop ? 'translateX(16px)' : 'translateX(0)',
                }}
              />
            </div>
          </button>
        </div>
      </div>

      {/* 添加帧 */}
      <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
        <div
          {...getRootProps()}
          className="border-2 border-dashed rounded-xl p-3 text-center cursor-pointer transition-all duration-200"
          style={{
            borderColor: isDragActive ? 'var(--accent-color)' : 'var(--border-color)',
            backgroundColor: isDragActive ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
          }}
        >
          <input {...getInputProps()} />
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {isDragActive ? '松开以上传' : '+ 添加帧'}
          </p>
        </div>
      </div>

      {/* 导出选项 */}
      <div className="p-3 flex-1">
        <div className="space-y-2">
          <button
            onClick={onExportGif}
            disabled={frames.length === 0}
            className="w-full py-2 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-1.5 text-sm"
            style={{
              backgroundColor: 'var(--accent-color)',
              color: '#ffffff',
            }}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            导出 GIF
          </button>

          <button
            onClick={onExportWebp}
            disabled={frames.length === 0}
            className="w-full py-2 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-1.5 text-sm"
            style={{
              backgroundColor: 'var(--bg-tertiary)',
              color: 'var(--text-primary)',
            }}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            WebP
          </button>

          <button
            onClick={onExportFrames}
            disabled={frames.length === 0}
            className="w-full py-2 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-1.5 text-sm"
            style={{
              backgroundColor: 'var(--bg-tertiary)',
              color: 'var(--text-primary)',
            }}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            所有帧
          </button>
        </div>

        <p className="text-xs mt-3 text-center" style={{ color: 'var(--text-tertiary)' }}>
          共 {frames.length} 帧
        </p>

        {/* 清空帧 */}
        <button
          onClick={onClearFrames}
          disabled={frames.length === 0}
          className="w-full mt-3 py-2 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-1.5 text-sm border"
          style={{
            borderColor: 'var(--border-color)',
            color: 'var(--text-secondary)',
          }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          清空
        </button>
      </div>
    </div>
  )
}
