import { useEditorStore } from '@/store/editorStore'
import { useSelectedLayer } from '@/hooks/useSelectedLayer'
import { useCallback, useEffect, useRef, useState } from 'react'

export function PropertiesPanel() {
  const selectedLayer = useSelectedLayer()
  const updateLayer = useEditorStore((state) => state.updateLayer)
  const setCanvas = useEditorStore((state) => state.setCanvas)
  const canvas = useEditorStore((state) => state.canvas)
  const layers = useEditorStore((state) => state.layers)
  const theme = useEditorStore((state) => state.theme)
  
  const previewRef = useRef<HTMLCanvasElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string>('')

  // 导出预览图
  const exportPreview = useCallback(async (format: string = 'png') => {
    if (!previewUrl) {
      alert('请先上传图片')
      return
    }
    
    try {
      // 从 Data URL 创建 Blob
      const response = await fetch(previewUrl)
      const blob = await response.blob()
      
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `avatar_${Date.now()}.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Export failed:', error)
      alert('导出失败，请重试')
    }
  }, [previewUrl])

  // 监听导出事件
  useEffect(() => {
    const handleExportEvent = (event: CustomEvent) => {
      const { format } = event.detail || { format: 'png' }
      exportPreview(format)
    }
    window.addEventListener('avatar-export', handleExportEvent as EventListener)
    return () => window.removeEventListener('avatar-export', handleExportEvent as EventListener)
  }, [exportPreview])

  // 生成预览图
  useEffect(() => {
    const generatePreview = async () => {
      const imageLayer = layers.find(l => l.type === 'image')
      if (!imageLayer || !imageLayer.src) {
        setPreviewUrl('')
        return
      }

      const previewCanvas = document.createElement('canvas')
      // 使用 willReadFrequently 优化频繁读取性能
      const ctx = previewCanvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return

      // 设置预览图尺寸 - 使用 2 倍尺寸以提高清晰度
      const displaySize = 200
      const dpr = 2  // 使用 2 倍像素比
      const previewSize = displaySize * dpr
      previewCanvas.width = previewSize
      previewCanvas.height = previewSize

      // 计算裁剪区域（448x448 区域在 640x640 画布中心）
      const clipSize = 448
      const canvasSize = 640
      const scale = previewSize / clipSize

      // 清空画布
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, previewSize, previewSize)

      // 保存上下文
      ctx.save()

      // 应用裁剪形状
      const centerX = previewSize / 2
      const centerY = previewSize / 2
      const radius = previewSize / 2

      ctx.beginPath()
      if (canvas.clipType === 'circle') {
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
      } else if (canvas.clipType === 'rounded') {
        const cornerRadius = 20 * scale
        ctx.roundRect(0, 0, previewSize, previewSize, cornerRadius)
      } else {
        ctx.rect(0, 0, previewSize, previewSize)
      }
      ctx.clip()

      // 按 zIndex 排序图层
      const sortedLayers = [...layers]
        .filter(l => l.visible)
        .sort((a, b) => a.zIndex - b.zIndex)

      // 绘制所有图层
      // 图层坐标是相对于 640x640 导出区域的，需要转换为相对于 448x448 裁剪区域的坐标
      const offsetX = (canvasSize - clipSize) / 2  // 96
      const offsetY = (canvasSize - clipSize) / 2  // 96
      
      for (const layer of sortedLayers) {
        if (layer.type === 'image' && layer.src) {
          // 绘制图片
          await new Promise<void>((resolve) => {
            const img = new Image()
            img.crossOrigin = 'anonymous'
            img.onload = () => {
              // 图层坐标减去偏移量，得到相对于裁剪区域的坐标
              const imgX = layer.x - offsetX
              const imgY = layer.y - offsetY
              const imgWidth = layer.width * layer.scaleX
              const imgHeight = layer.height * layer.scaleY

              ctx.save()
              ctx.globalAlpha = layer.opacity
              ctx.translate((imgX + imgWidth / 2) * scale, (imgY + imgHeight / 2) * scale)
              ctx.rotate((layer.rotation * Math.PI) / 180)
              ctx.translate(-(imgX + imgWidth / 2) * scale, -(imgY + imgHeight / 2) * scale)
              
              ctx.drawImage(
                img,
                imgX * scale,
                imgY * scale,
                imgWidth * scale,
                imgHeight * scale
              )
              ctx.restore()
              resolve()
            }
            img.onerror = () => resolve()
            img.src = layer.src
          })
        } else if (layer.type === 'sticker' && layer.src) {
          // 绘制贴纸（图片）
          await new Promise<void>((resolve) => {
            const img = new Image()
            img.crossOrigin = 'anonymous'
            img.onload = () => {
              // 图层坐标减去偏移量
              const stickerX = layer.x - offsetX
              const stickerY = layer.y - offsetY
              const stickerWidth = layer.width * layer.scaleX
              const stickerHeight = layer.height * layer.scaleY

              ctx.save()
              ctx.globalAlpha = layer.opacity
              ctx.translate((stickerX + stickerWidth / 2) * scale, (stickerY + stickerHeight / 2) * scale)
              ctx.rotate((layer.rotation * Math.PI) / 180)
              ctx.translate(-(stickerX + stickerWidth / 2) * scale, -(stickerY + stickerHeight / 2) * scale)
              
              ctx.drawImage(
                img,
                stickerX * scale,
                stickerY * scale,
                stickerWidth * scale,
                stickerHeight * scale
              )
              ctx.restore()
              resolve()
            }
            img.onerror = () => resolve()
            img.src = layer.src
          })
        } else if (layer.type === 'badge' && layer.badge) {
          // 绘制角标 - 使用更大的尺寸
          ctx.save()
          ctx.globalAlpha = layer.opacity
          // 图层坐标减去偏移量
          const badgeX = layer.x - offsetX
          const badgeY = layer.y - offsetY
          // 增大角标基础尺寸，与画布上的角标保持一致
          const badgeSize = 48 * scale
          
          if (layer.badge.type === 'dot') {
            // 圆点角标
            ctx.beginPath()
            ctx.arc(badgeX * scale + badgeSize / 2, badgeY * scale + badgeSize / 2, badgeSize / 2, 0, Math.PI * 2)
            ctx.fillStyle = layer.badge.backgroundColor
            ctx.fill()
          } else if (layer.badge.type === 'number') {
            // 数字角标
            const count = layer.badge.count || 0
            const text = count > 99 ? '99+' : String(count)
            const textLength = text.length
            
            // 根据文字长度计算角标样式（参考 BadgeEditor 的逻辑）
            let badgeWidth: number
            let fontSize: number
            
            if (textLength === 1) {
              // 单个字符：正圆
              badgeWidth = badgeSize
              fontSize = 24 * scale
            } else if (textLength === 2) {
              // 两个字符：椭圆
              badgeWidth = badgeSize * 1.2
              fontSize = 20 * scale
            } else {
              // 三个字符及以上：长胶囊
              badgeWidth = badgeSize * 1.4
              fontSize = 16 * scale
            }
            
            ctx.beginPath()
            ctx.roundRect(badgeX * scale, badgeY * scale, badgeWidth, badgeSize, badgeSize / 2)
            ctx.fillStyle = layer.badge.backgroundColor
            ctx.fill()
            
            // 文字居中绘制
            ctx.fillStyle = layer.badge.textColor
            ctx.font = `bold ${fontSize}px Arial`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(text, badgeX * scale + badgeWidth / 2, badgeY * scale + badgeSize / 2)
          } else if (layer.badge.type === 'text' && layer.badge.text) {
            // 文本角标
            const text = layer.badge.text
            const textLength = text.length
            
            // 根据文字长度计算角标样式
            let badgeWidth: number
            let fontSize: number
            
            if (textLength === 1) {
              badgeWidth = badgeSize
              fontSize = 24 * scale
            } else if (textLength === 2) {
              badgeWidth = badgeSize * 1.2
              fontSize = 20 * scale
            } else {
              badgeWidth = badgeSize * 1.4
              fontSize = 16 * scale
            }
            
            ctx.beginPath()
            ctx.roundRect(badgeX * scale, badgeY * scale, badgeWidth, badgeSize, badgeSize / 2)
            ctx.fillStyle = layer.badge.backgroundColor
            ctx.fill()
            
            // 文字居中绘制
            ctx.fillStyle = layer.badge.textColor
            ctx.font = `bold ${fontSize}px Arial`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(text, badgeX * scale + badgeWidth / 2, badgeY * scale + badgeSize / 2)
          }
          ctx.restore()
        }
      }

      ctx.restore()

      // 转换为 URL
      setPreviewUrl(previewCanvas.toDataURL('image/png'))
    }

    generatePreview()
  }, [layers, canvas.clipType])

  // 渲染预览区域
  const renderPreview = () => {
    const hasImage = layers.some(l => l.type === 'image')
    
    if (!hasImage) {
      return (
        <div 
          className="w-full aspect-square rounded-lg flex items-center justify-center"
          style={{ backgroundColor: 'var(--bg-secondary)', border: '1px dashed var(--border-color)' }}
        >
          <div className="text-center">
            <svg className="w-12 h-12 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>请先上传图片</p>
          </div>
        </div>
      )
    }

    return (
      <div className="w-full aspect-square rounded-lg overflow-hidden" style={{ backgroundColor: '#ffffff' }}>
        {previewUrl ? (
          <img 
            src={previewUrl} 
            alt="头像预览" 
            className="w-full h-full object-cover"
            style={{
              borderRadius: canvas.clipType === 'circle' ? '50%' : canvas.clipType === 'rounded' ? '12px' : '0'
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: 'var(--accent-color)' }} />
          </div>
        )}
      </div>
    )
  }

  if (!selectedLayer) {
    return (
      <div className="w-full h-full flex flex-col overflow-auto" style={{ backgroundColor: 'var(--panel-bg)' }}>
        {/* 预览区域 */}
        <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>头像预览</h3>
          {renderPreview()}
        </div>
        
        {/* 画布设置 */}
        <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>画布设置</h3>
        </div>
        <div className="p-3 space-y-4">
          <section>
            <h4 className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--text-tertiary)' }}>尺寸</h4>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>宽度 (px)</label>
                <input type="number" min="100" max="1024" step="10" className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={canvas.width} onChange={(e) => setCanvas({ width: Math.max(100, Math.min(1024, Number(e.target.value))) })} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>高度 (px)</label>
                <input type="number" min="100" max="1024" step="10" className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={canvas.height} onChange={(e) => setCanvas({ height: Math.max(100, Math.min(1024, Number(e.target.value))) })} />
              </div>
            </div>
          </section>
          <section>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>背景</h4>
              <button onClick={() => setCanvas({ backgroundColor: '#ffffff' })} className="text-xs px-2 py-1 rounded transition-colors" style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>重置默认</button>
            </div>
            <div className="space-y-2">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>背景颜色</label>
                <div className="flex items-center gap-2">
                  <input type="color" className="w-8 h-8 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--border-color)' }} value={canvas.backgroundColor} onChange={(e) => setCanvas({ backgroundColor: e.target.value })} />
                  <input type="text" className="flex-1 px-2 py-1.5 text-sm border rounded-lg font-mono uppercase" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={canvas.backgroundColor} onChange={(e) => setCanvas({ backgroundColor: e.target.value })} />
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>提示：设置为 #ffffff 可跟随主题自动切换</p>
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>裁剪类型</label>
                <select className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={canvas.clipType} onChange={(e) => setCanvas({ clipType: e.target.value as 'none' | 'circle' | 'rounded' })}>
                  <option value="none">无裁剪</option>
                  <option value="circle">圆形</option>
                  <option value="rounded">圆角</option>
                </select>
              </div>
            </div>
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full h-full flex flex-col overflow-auto" style={{ backgroundColor: 'var(--panel-bg)' }}>
      {/* 预览区域 */}
      <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
        <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>头像预览</h3>
        {renderPreview()}
      </div>

      {/* 属性设置 */}
      <div className="p-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
        <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>属性</h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
          {selectedLayer.type === 'image' ? '图片' : selectedLayer.type === 'sticker' ? '贴纸' : selectedLayer.type === 'badge' ? '角标' : '图层'}
        </p>
      </div>
      
      <div className="p-3 space-y-4">
        <section>
          <h4 className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--text-tertiary)' }}>位置</h4>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>X 坐标</label>
              <input type="number" className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={Math.round(selectedLayer.x)} onChange={(e) => updateLayer(selectedLayer.id, { x: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Y 坐标</label>
              <input type="number" className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={Math.round(selectedLayer.y)} onChange={(e) => updateLayer(selectedLayer.id, { y: Number(e.target.value) })} />
            </div>
          </div>
        </section>

        {selectedLayer.type === 'badge' && selectedLayer.badge && (
          <section className="border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
            <h4 className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--text-tertiary)' }}>角标设置</h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>角标类型</label>
                <select className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={selectedLayer.badge.type} onChange={(e) => { const type = e.target.value as 'dot' | 'number' | 'text' | 'icon'; updateLayer(selectedLayer.id, { badge: { ...selectedLayer.badge!, type } as any }) }}>
                  <option value="dot">圆点</option>
                  <option value="number">数字</option>
                  <option value="text">文本</option>
                </select>
              </div>
              {selectedLayer.badge.type === 'number' && (
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>数字</label>
                  <input type="number" min="0" max="999" className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={selectedLayer.badge.count || 0} onChange={(e) => updateLayer(selectedLayer.id, { badge: { ...selectedLayer.badge!, count: Math.max(0, Math.min(999, Number(e.target.value))) } as any })} />
                </div>
              )}
              {selectedLayer.badge.type === 'text' && (
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>文本</label>
                  <input type="text" maxLength={5} className="w-full px-2 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-all" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }} value={selectedLayer.badge.text || ''} onChange={(e) => updateLayer(selectedLayer.id, { badge: { ...selectedLayer.badge!, text: e.target.value.substring(0, 5) } as any })} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>背景色</label>
                  <input type="color" className="w-full h-8 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--border-color)' }} value={selectedLayer.badge.backgroundColor} onChange={(e) => updateLayer(selectedLayer.id, { badge: { ...selectedLayer.badge!, backgroundColor: e.target.value } as any })} />
                </div>
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>文字色</label>
                  <input type="color" className="w-full h-8 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--border-color)' }} value={selectedLayer.badge.textColor} onChange={(e) => updateLayer(selectedLayer.id, { badge: { ...selectedLayer.badge!, textColor: e.target.value } as any })} />
                </div>
              </div>
            </div>
          </section>
        )}

        <section>
          <h4 className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--text-tertiary)' }}>变换</h4>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>旋转角度</label>
                <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{selectedLayer.rotation}°</span>
              </div>
              <input type="range" min="0" max="360" value={selectedLayer.rotation} onChange={(e) => updateLayer(selectedLayer.id, { rotation: Number(e.target.value) })} className="w-full h-1.5 rounded-lg appearance-none cursor-pointer" style={{ backgroundColor: 'var(--bg-tertiary)', accentColor: 'var(--accent-color)' }} />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>透明度</label>
                <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{Math.round(selectedLayer.opacity * 100)}%</span>
              </div>
              <input type="range" min="0" max="100" value={selectedLayer.opacity * 100} onChange={(e) => updateLayer(selectedLayer.id, { opacity: Number(e.target.value) / 100 })} className="w-full h-1.5 rounded-lg appearance-none cursor-pointer" style={{ backgroundColor: 'var(--bg-tertiary)', accentColor: 'var(--accent-color)' }} />
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
