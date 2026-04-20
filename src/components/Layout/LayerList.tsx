import { useEditorStore } from '@/store/editorStore'
import type { Layer } from '@/types/editor'

interface LayerListProps {
  className?: string
}

export function LayerList({ className }: LayerListProps) {
  const layers = useEditorStore((state) => state.layers)
  const selectedId = useEditorStore((state) => state.selectedId)
  const selectLayer = useEditorStore((state) => state.selectLayer)
  const removeLayer = useEditorStore((state) => state.removeLayer)
  const updateLayer = useEditorStore((state) => state.updateLayer)

  const sortedLayers = [...layers].sort((a, b) => b.zIndex - a.zIndex)

  const getLayerIcon = (layer: Layer) => {
    switch (layer.type) {
      case 'image':
        return '🖼️'
      case 'sticker':
        return '😊'
      case 'badge':
        return '🔴'
      case 'text':
        return '📝'
      default:
        return '📄'
    }
  }

  const getLayerName = (layer: Layer) => {
    switch (layer.type) {
      case 'image':
        return '图片'
      case 'sticker':
        return '贴纸'
      case 'badge':
        return `角标 (${layer.badge?.type === 'number' ? layer.badge.count || 0 : layer.badge?.text || '红点'})`
      case 'text':
        return '文字'
      default:
        return '图层'
    }
  }

  const handleMoveUp = (layer: Layer) => {
    const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex)
    const index = sorted.findIndex((l) => l.id === layer.id)
    if (index < sorted.length - 1) {
      const aboveLayer = sorted[index + 1]
      updateLayer(layer.id, { zIndex: aboveLayer.zIndex })
      updateLayer(aboveLayer.id, { zIndex: layer.zIndex })
    }
  }

  const handleMoveDown = (layer: Layer) => {
    const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex)
    const index = sorted.findIndex((l) => l.id === layer.id)
    if (index > 0) {
      const belowLayer = sorted[index - 1]
      updateLayer(layer.id, { zIndex: belowLayer.zIndex })
      updateLayer(belowLayer.id, { zIndex: layer.zIndex })
    }
  }

  return (
    <div className={className}>
      {sortedLayers.length === 0 ? (
        <div className="text-center py-6">
          <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>暂无图层</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>上传图片或添加贴纸</p>
        </div>
      ) : (
        <div className="space-y-1">
          {sortedLayers.map((layer) => (
            <div
              key={layer.id}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-all duration-150 ${
                layer.id === selectedId ? 'ring-2 ring-[#4A90D9]' : ''
              }`}
              style={{
                backgroundColor: layer.id === selectedId ? 'var(--bg-tertiary)' : 'transparent'
              }}
              onClick={() => selectLayer(layer.id)}
            >
              {/* 图标 */}
              <span className="text-sm flex-shrink-0">{getLayerIcon(layer)}</span>
              
              {/* 名称 */}
              <span className="text-xs flex-1 truncate" style={{ color: 'var(--text-primary)' }}>
                {getLayerName(layer)}
              </span>

              {/* 可见性切换 */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  updateLayer(layer.id, { visible: !layer.visible })
                }}
                className="p-0.5 rounded transition-colors flex-shrink-0"
                style={{ color: layer.visible ? 'var(--text-secondary)' : 'var(--text-tertiary)' }}
                title={layer.visible ? '隐藏' : '显示'}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {layer.visible ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  )}
                </svg>
              </button>

              {/* 上移按钮 */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleMoveUp(layer)
                }}
                className="p-0.5 rounded transition-colors flex-shrink-0"
                style={{ color: 'var(--text-secondary)' }}
                title="上移"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                </svg>
              </button>

              {/* 下移按钮 */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleMoveDown(layer)
                }}
                className="p-0.5 rounded transition-colors flex-shrink-0"
                style={{ color: 'var(--text-secondary)' }}
                title="下移"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* 删除按钮 */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  removeLayer(layer.id)
                }}
                className="p-0.5 rounded transition-colors flex-shrink-0"
                style={{ color: '#ef4444' }}
                title="删除"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
