import { useState } from 'react'
import { useEditorStore } from '@/store/editorStore'
import type { Layer } from '@/types/editor'

export function LayersPanel() {
  const layers = useEditorStore((state) => state.layers)
  const selectedId = useEditorStore((state) => state.selectedId)
  const selectLayer = useEditorStore((state) => state.selectLayer)
  const removeLayer = useEditorStore((state) => state.removeLayer)
  const updateLayer = useEditorStore((state) => state.updateLayer)

  // 拖动状态
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  // 按 zIndex 排序，高的在前面（顶层在上）
  const sortedLayers = [...layers].sort((a, b) => b.zIndex - a.zIndex)

  // 获取图层类型图标
  const getLayerIcon = (layer: Layer) => {
    switch (layer.type) {
      case 'image':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        )
      case 'sticker':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        )
      case 'badge':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
          </svg>
        )
      default:
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
          </svg>
        )
    }
  }

  // 获取图层显示名称
  const getLayerName = (layer: Layer, index: number) => {
    const typeNames: Record<string, string> = {
      image: '图片',
      sticker: '贴纸',
      frame: '边框',
      text: '文字',
      badge: '角标',
    }
    return `${typeNames[layer.type] || '图层'} ${index + 1}`
  }

  // 上移图层 - 与上方的图层交换 zIndex
  const handleMoveUp = (layer: Layer, currentIndex: number) => {
    if (currentIndex <= 0) return
    
    const aboveLayer = sortedLayers[currentIndex - 1]
    const currentZIndex = layer.zIndex
    const aboveZIndex = aboveLayer.zIndex
    
    updateLayer(layer.id, { zIndex: aboveZIndex })
    updateLayer(aboveLayer.id, { zIndex: currentZIndex })
  }

  // 下移图层 - 与下方的图层交换 zIndex
  const handleMoveDown = (layer: Layer, currentIndex: number) => {
    if (currentIndex >= sortedLayers.length - 1) return
    
    const belowLayer = sortedLayers[currentIndex + 1]
    const currentZIndex = layer.zIndex
    const belowZIndex = belowLayer.zIndex
    
    updateLayer(layer.id, { zIndex: belowZIndex })
    updateLayer(belowLayer.id, { zIndex: currentZIndex })
  }

  // 删除图层
  const handleDelete = (layerId: string) => {
    removeLayer(layerId)
  }

  // 处理拖动排序 - 重新计算所有 zIndex
  const handleReorder = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return

    // 获取当前排序的图层数组
    const newSortedLayers = [...sortedLayers]
    const [movedLayer] = newSortedLayers.splice(fromIndex, 1)
    newSortedLayers.splice(toIndex, 0, movedLayer)

    // 重新分配 zIndex，确保每个图层都有唯一的 zIndex
    // 顶层（索引0）有最高的 zIndex
    newSortedLayers.forEach((layer, index) => {
      const newZIndex = newSortedLayers.length - 1 - index
      if (layer.zIndex !== newZIndex) {
        updateLayer(layer.id, { zIndex: newZIndex })
      }
    })
  }

  if (layers.length === 0) {
    return (
      <div 
        className="w-full h-full flex flex-col"
        style={{ backgroundColor: 'var(--panel-bg)' }}
      >
        <div className="flex-1 flex items-center justify-center p-4">
          <p className="text-xs text-center" style={{ color: 'var(--text-tertiary)' }}>
            暂无图层<br />上传图片或添加贴纸
          </p>
        </div>
      </div>
    )
  }

  return (
    <div 
      className="w-full h-full flex flex-col"
      style={{ backgroundColor: 'var(--panel-bg)' }}
    >
      <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
        <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{layers.length} 个图层</p>
      </div>

      <div className="flex-1 overflow-auto">
        {sortedLayers.map((layer, index) => {
          const isSelected = layer.id === selectedId
          const isDragging = layer.id === draggedId
          const isDragOver = dragOverIndex === index

          return (
            <div
              key={layer.id}
              className="flex items-center gap-2 px-3 py-2 border-b cursor-pointer transition-all duration-200"
              style={{
                backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.1)' : isDragOver ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
                borderColor: 'var(--border-color)',
                opacity: isDragging ? 0.5 : 1,
                borderTop: isDragOver ? '2px solid var(--accent-color)' : undefined
              }}
            >
              {/* 拖动把手 */}
              <div 
                draggable
                onDragStart={(e) => {
                  setDraggedId(layer.id)
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(index))
                }}
                onDragEnd={() => {
                  setDraggedId(null)
                  setDragOverIndex(null)
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (layer.id !== draggedId) {
                    setDragOverIndex(index)
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const fromIndex = parseInt(e.dataTransfer.getData('text/plain'))
                  handleReorder(fromIndex, index)
                  setDraggedId(null)
                  setDragOverIndex(null)
                }}
                className="cursor-grab active:cursor-grabbing p-1"
                style={{ color: 'var(--text-tertiary)' }}
                title="拖动排序"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                </svg>
              </div>

              {/* 图层预览 */}
              <div 
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-color)' : 'var(--bg-tertiary)',
                  color: isSelected ? '#ffffff' : 'var(--text-secondary)'
                }}
                onClick={() => selectLayer(layer.id)}
              >
                {layer.src ? (
                  <img
                    src={layer.src}
                    alt=""
                    className="w-full h-full object-cover rounded-lg"
                  />
                ) : (
                  getLayerIcon(layer)
                )}
              </div>

              {/* 图层信息 */}
              <div 
                className="flex-1 min-w-0"
                onClick={() => selectLayer(layer.id)}
              >
                <p 
                  className="text-sm font-medium truncate"
                  style={{ color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                >
                  {getLayerName(layer, index)}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                  {Math.round(layer.width)} × {Math.round(layer.height)}
                </p>
              </div>

              {/* 操作按钮 */}
              <div className="flex items-center gap-1">
                {/* 上移按钮 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleMoveUp(layer, index)
                  }}
                  disabled={index === 0}
                  className="p-1 rounded transition-colors hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ color: 'var(--text-secondary)' }}
                  title="上移"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" strokeWidth={2} />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12l-4-4-4 4" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 16V8" />
                  </svg>
                </button>

                {/* 下移按钮 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleMoveDown(layer, index)
                  }}
                  disabled={index === sortedLayers.length - 1}
                  className="p-1 rounded transition-colors hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ color: 'var(--text-secondary)' }}
                  title="下移"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" strokeWidth={2} />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12l4 4 4-4" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v8" />
                  </svg>
                </button>

                {/* 删除按钮 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDelete(layer.id)
                  }}
                  className="p-1 rounded transition-colors hover:bg-red-100"
                  style={{ color: '#ef4444' }}
                  title="删除"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6h18" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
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
