import type { GifFrame } from './GifEditor'

interface GifPropertiesPanelProps {
  selectedFrame: GifFrame | undefined
  frames: GifFrame[]
  onUpdateDelay: (id: string, delay: number) => void
}

export function GifPropertiesPanel({
  selectedFrame,
  frames,
  onUpdateDelay,
}: GifPropertiesPanelProps) {
  return (
    <div
      className="w-full h-full flex flex-col overflow-auto"
      style={{
        backgroundColor: 'var(--panel-bg)',
      }}
    >
      <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
        <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
          帧属性
        </h3>
      </div>

      {selectedFrame ? (
        <div className="p-3 space-y-3">
          {/* 帧信息 */}
          <section>
            <h4
              className="text-xs font-medium uppercase tracking-wider mb-2"
              style={{ color: 'var(--text-tertiary)' }}
            >
              基本信息
            </h4>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  尺寸
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                  {selectedFrame.imageData.width} × {selectedFrame.imageData.height}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  帧编号
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                  {frames.findIndex((f) => f.id === selectedFrame.id) + 1} / {frames.length}
                </span>
              </div>
            </div>
          </section>

          {/* 延迟设置 */}
          <section>
            <h4
              className="text-xs font-medium uppercase tracking-wider mb-2"
              style={{ color: 'var(--text-tertiary)' }}
            >
              延迟时间
            </h4>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
                显示时长 (毫秒)
              </label>
              <input
                type="number"
                min="10"
                max="10000"
                step="10"
                value={selectedFrame.delay}
                onChange={(e) => onUpdateDelay(selectedFrame.id, Number(e.target.value))}
                className="w-full px-2 py-1.5 text-xs border rounded-lg focus:outline-none focus:ring-2 transition-all"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              />
              <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>
                1000ms = 1秒
              </p>
            </div>
          </section>

          {/* 快速设置 */}
          <section>
            <h4
              className="text-xs font-medium uppercase tracking-wider mb-2"
              style={{ color: 'var(--text-tertiary)' }}
            >
              快速设置
            </h4>
            <div className="grid grid-cols-3 gap-1.5">
              {[100, 200, 500, 1000, 1500, 2000].map((delay) => (
                <button
                  key={delay}
                  onClick={() => onUpdateDelay(selectedFrame.id, delay)}
                  className="py-1.5 px-1 text-xs rounded-lg border transition-all duration-200"
                  style={{
                    backgroundColor:
                      selectedFrame.delay === delay ? 'var(--accent-color)' : 'var(--bg-secondary)',
                    borderColor: 'var(--border-color)',
                    color: selectedFrame.delay === delay ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {delay}ms
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center p-3">
          <p className="text-xs text-center" style={{ color: 'var(--text-tertiary)' }}>
            选择一帧查看属性
          </p>
        </div>
      )}

      {/* 统计信息 */}
      <div
        className="mt-auto p-3 border-t"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <h4
          className="text-xs font-medium uppercase tracking-wider mb-2"
          style={{ color: 'var(--text-tertiary)' }}
        >
          统计信息
        </h4>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              总帧数
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {frames.length}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              总时长
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {(frames.reduce((sum, f) => sum + f.delay, 0) / 1000).toFixed(2)}s
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              平均帧率
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {frames.length > 0
                ? Math.round(1000 / (frames.reduce((sum, f) => sum + f.delay, 0) / frames.length))
                : 0}{' '}
              FPS
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
