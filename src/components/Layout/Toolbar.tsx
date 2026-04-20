import { useCallback, useState, useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import { useEditorStore } from '@/store/editorStore'
import { STICKER_CATEGORIES } from '@/constants/resources'
import { ManualCutout } from '@/components/AvatarEditor/ManualCutout'
import type { Layer, BadgeConfig } from '@/types/editor'

// 手机消息未读角标预设
// 参考微信/QQ/iOS 设计规范
const BADGE_PRESETS: Array<{ id: string; name: string; config: Partial<BadgeConfig> }> = [
  { id: 'red-dot', name: '红点', config: { type: 'dot', backgroundColor: '#FF3B30', textColor: '#FFFFFF' } },
  { id: 'num-1', name: '1', config: { type: 'number', count: 1, backgroundColor: '#FF3B30', textColor: '#FFFFFF' } },
  { id: 'num-5', name: '5', config: { type: 'number', count: 5, backgroundColor: '#FF3B30', textColor: '#FFFFFF' } },
  { id: 'num-99', name: '99+', config: { type: 'number', count: 99, backgroundColor: '#FF3B30', textColor: '#FFFFFF' } },
  { id: 'wechat-green', name: '微信绿', config: { type: 'number', count: 1, backgroundColor: '#07C160', textColor: '#FFFFFF' } },
  { id: 'qq-blue', name: 'QQ蓝', config: { type: 'number', count: 1, backgroundColor: '#12B7F5', textColor: '#FFFFFF' } },
  { id: 'text-new', name: 'NEW', config: { type: 'text', text: 'NEW', backgroundColor: '#FF3B30', textColor: '#FFFFFF' } },
  { id: 'text-hot', name: 'HOT', config: { type: 'text', text: 'HOT', backgroundColor: '#FF9500', textColor: '#FFFFFF' } },
]

export function Toolbar() {
  const addLayer = useEditorStore((state) => state.addLayer)
  const setImageLayer = useEditorStore((state) => state.setImageLayer)
  const selectLayer = useEditorStore((state) => state.selectLayer)
  const setCanvas = useEditorStore((state) => state.setCanvas)
  const canvas = useEditorStore((state) => state.canvas)
  
  const [activeStickerCategory, setActiveStickerCategory] = useState<string>(STICKER_CATEGORIES[0].id)
  const [expandedSections, setExpandedSections] = useState({
    stickers: true,
    badge: true,
    custom: true,
  })
  const [showCutout, setShowCutout] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isUploadingSticker, setIsUploadingSticker] = useState(false)
  const [customStickers, setCustomStickers] = useState<Array<{ id: string; name: string; src: string }>>([])
  const [uploadedImage, setUploadedImage] = useState<string | null>(null)

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return
      
      setIsUploading(true)
      const file = acceptedFiles[0]
      
      if (!file.type.startsWith('image/')) {
        alert('请上传图片文件')
        setIsUploading(false)
        return
      }
      
      if (file.size > 10 * 1024 * 1024) {
        alert('图片大小不能超过 10MB')
        setIsUploading(false)
        return
      }

      const reader = new FileReader()
      
      reader.onload = () => {
        const img = new globalThis.Image()
        
        img.onload = () => {
          // 保存上传的图片用于预览
          setUploadedImage(reader.result as string)
          
          // 画布尺寸设置为 640x640（微信/QQ头像标准尺寸）
          const canvasSize = 640
          
          // 头像区域为画布的 70%
          const clipSize = canvasSize * 0.7
          
          // 计算缩放比例，让图片填满头像区域（cover模式）
          const scale = Math.max(clipSize / img.width, clipSize / img.height)
          
          // 计算图片在画布中的尺寸
          const scaledWidth = img.width * scale
          const scaledHeight = img.height * scale
          
          // 图片居中放置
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
          setCanvas({ width: canvasSize, height: canvasSize, clipType: canvas.clipType || 'circle' })
          setIsUploading(false)
        }
        
        img.onerror = () => {
          alert('图片加载失败')
          setIsUploading(false)
        }
        
        img.src = reader.result as string
      }
      
      reader.onerror = () => {
        alert('文件读取失败')
        setIsUploading(false)
      }
      
      reader.readAsDataURL(file)
    },
    [setImageLayer, selectLayer, setCanvas]
  )

  const onDropSticker = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return
      
      setIsUploadingSticker(true)
      const file = acceptedFiles[0]
      
      if (!file.type.startsWith('image/')) {
        alert('请上传图片文件')
        setIsUploadingSticker(false)
        return
      }
      
      if (file.size > 5 * 1024 * 1024) {
        alert('贴图大小不能超过 5MB')
        setIsUploadingSticker(false)
        return
      }

      const reader = new FileReader()
      
      reader.onload = () => {
        const newSticker = {
          id: crypto.randomUUID(),
          name: file.name.replace(/\.[^/.]+$/, ''),
          src: reader.result as string,
        }
        
        setCustomStickers(prev => [...prev, newSticker])
        setIsUploadingSticker(false)
      }
      
      reader.onerror = () => {
        alert('文件读取失败')
        setIsUploadingSticker(false)
      }
      
      reader.readAsDataURL(file)
    },
    []
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
    },
    maxFiles: 1,
    multiple: false,
  })

  const { getRootProps: getStickerRootProps, getInputProps: getStickerInputProps, isDragActive: isStickerDragActive } = useDropzone({
    onDrop: onDropSticker,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
    },
    maxFiles: 1,
    multiple: false,
  })

  const handleAddSticker = useCallback((sticker: { id: string; emoji: string; name: string }) => {
    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = 120
    tempCanvas.height = 120
    const ctx = tempCanvas.getContext('2d')
    if (!ctx) return

    ctx.font = '90px "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(sticker.emoji, 60, 60)

    const stickerUrl = tempCanvas.toDataURL('image/png', 1.0)
    const img = new globalThis.Image()
    
    img.onload = () => {
      const layer: Layer = {
        id: crypto.randomUUID(),
        type: 'sticker',
        x: 220,
        y: 220,
        width: 80,
        height: 80,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        src: stickerUrl,
        image: img,
        zIndex: 1,
      }
      addLayer(layer)
      selectLayer(layer.id)
    }
    
    img.src = stickerUrl
  }, [addLayer, selectLayer])

  const handleAddCustomSticker = useCallback((sticker: { id: string; name: string; src: string }) => {
    const img = new globalThis.Image()
    
    img.onload = () => {
      const layer: Layer = {
        id: crypto.randomUUID(),
        type: 'sticker',
        x: 220,
        y: 220,
        width: 100,
        height: 100,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        src: sticker.src,
        image: img,
        zIndex: 1,
      }
      addLayer(layer)
      selectLayer(layer.id)
    }
    
    img.src = sticker.src
  }, [addLayer, selectLayer])

  const handleDeleteCustomSticker = useCallback((id: string) => {
    setCustomStickers(prev => prev.filter(s => s.id !== id))
  }, [])

  // 添加角标图层
  const handleAddBadge = useCallback((preset: typeof BADGE_PRESETS[0]) => {
    const layer: Layer = {
      id: crypto.randomUUID(),
      type: 'badge',
      x: 380,
      y: 40,
      width: 50,
      height: 50,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      badge: preset.config as BadgeConfig,
      zIndex: 10,
    }
    addLayer(layer)
    selectLayer(layer.id)
  }, [addLayer, selectLayer])

  const currentCategory = useMemo(() => 
    STICKER_CATEGORIES.find(cat => cat.id === activeStickerCategory),
    [activeStickerCategory]
  )

  return (
    <div 
      className="w-full h-full flex flex-col transition-all duration-300"
      style={{ 
        backgroundColor: 'var(--panel-bg)',
      }}
    >
      {/* 头像形状选择 */}
      <div className="p-4 border-b" style={{ borderColor: 'var(--border-color)' }}>
        <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>头像形状</h3>
        
        {/* 形状切换按钮 */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCanvas({ clipType: 'circle' })}
            className={`flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all duration-200 ${
              canvas.clipType === 'circle' 
                ? 'border-[var(--accent-color)]' 
                : 'border-transparent hover:border-gray-300'
            }`}
            style={{ 
              backgroundColor: canvas.clipType === 'circle' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)'
            }}
          >
            <div 
              className="w-12 h-12 border-2 border-dashed flex items-center justify-center"
              style={{ 
                borderColor: canvas.clipType === 'circle' ? 'var(--accent-color)' : 'var(--border-color)',
                borderRadius: '50%',
                backgroundColor: 'var(--bg-primary)'
              }}
            >
              <svg className="w-6 h-6" style={{ color: canvas.clipType === 'circle' ? 'var(--accent-color)' : 'var(--text-tertiary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <circle cx="12" cy="12" r="10" />
              </svg>
            </div>
            <span className="text-xs" style={{ color: canvas.clipType === 'circle' ? 'var(--accent-color)' : 'var(--text-secondary)' }}>圆形</span>
          </button>
          
          <button
            onClick={() => setCanvas({ clipType: 'rounded' })}
            className={`flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all duration-200 ${
              canvas.clipType === 'rounded' 
                ? 'border-[var(--accent-color)]' 
                : 'border-transparent hover:border-gray-300'
            }`}
            style={{ 
              backgroundColor: canvas.clipType === 'rounded' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)'
            }}
          >
            <div 
              className="w-12 h-12 border-2 border-dashed flex items-center justify-center"
              style={{ 
                borderColor: canvas.clipType === 'rounded' ? 'var(--accent-color)' : 'var(--border-color)',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-primary)'
              }}
            >
              <svg className="w-6 h-6" style={{ color: canvas.clipType === 'rounded' ? 'var(--accent-color)' : 'var(--text-tertiary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <rect x="3" y="3" width="18" height="18" rx="4" ry="4" />
              </svg>
            </div>
            <span className="text-xs" style={{ color: canvas.clipType === 'rounded' ? 'var(--accent-color)' : 'var(--text-secondary)' }}>圆角</span>
          </button>
          
          <button
            onClick={() => setCanvas({ clipType: 'none' })}
            className={`flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all duration-200 ${
              canvas.clipType === 'none' 
                ? 'border-[var(--accent-color)]' 
                : 'border-transparent hover:border-gray-300'
            }`}
            style={{ 
              backgroundColor: canvas.clipType === 'none' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)'
            }}
          >
            <div 
              className="w-12 h-12 border-2 border-dashed flex items-center justify-center"
              style={{ 
                borderColor: canvas.clipType === 'none' ? 'var(--accent-color)' : 'var(--border-color)',
                borderRadius: '2px',
                backgroundColor: 'var(--bg-primary)'
              }}
            >
              <svg className="w-6 h-6" style={{ color: canvas.clipType === 'none' ? 'var(--accent-color)' : 'var(--text-tertiary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <rect x="3" y="3" width="18" height="18" />
              </svg>
            </div>
            <span className="text-xs" style={{ color: canvas.clipType === 'none' ? 'var(--accent-color)' : 'var(--text-secondary)' }}>方形</span>
          </button>
        </div>
      </div>

      {/* 内容区域 - 一级列表展示（可折叠） */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* 贴纸分类 */}
        <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border-color)' }}>
          <button
            onClick={() => setExpandedSections(prev => ({ ...prev, stickers: !prev.stickers }))}
            className="w-full flex items-center justify-between p-3 transition-colors duration-200 hover:bg-opacity-50"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <h3 className="font-semibold text-sm flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <span className="w-1 h-4 rounded-full" style={{ backgroundColor: 'var(--accent-color)' }}></span>
              贴纸
            </h3>
            <svg 
              className={`w-4 h-4 transition-transform duration-200 ${expandedSections.stickers ? 'rotate-180' : ''}`}
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
              style={{ color: 'var(--text-secondary)' }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {expandedSections.stickers && (
            <div className="p-3 space-y-3">
              {/* 分类标签 */}
              <div className="flex flex-wrap gap-1.5">
                {STICKER_CATEGORIES.map((category) => (
                  <button
                    key={category.id}
                    onClick={() => setActiveStickerCategory(category.id)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg transition-all duration-200"
                    style={{
                      backgroundColor: activeStickerCategory === category.id ? 'var(--accent-color)' : 'var(--bg-tertiary)',
                      color: activeStickerCategory === category.id ? '#ffffff' : 'var(--text-secondary)'
                    }}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
              
              {/* 贴纸网格 - 使用 flex-wrap 动态换行 */}
              <div 
                className="flex flex-wrap gap-2 justify-center"
                style={{
                  padding: '4px'
                }}
              >
                {currentCategory?.stickers.map((sticker) => (
                  <button
                    key={sticker.id}
                    onClick={() => handleAddSticker(sticker)}
                    className="w-[68px] h-[68px] rounded-xl border-2 transition-all duration-200 text-2xl flex items-center justify-center hover:shadow-md flex-shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-color)'
                    }}
                    title={sticker.name}
                  >
                    {sticker.emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 角标预设 */}
        <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border-color)' }}>
          <button
            onClick={() => setExpandedSections(prev => ({ ...prev, badge: !prev.badge }))}
            className="w-full flex items-center justify-between p-3 transition-colors duration-200 hover:bg-opacity-50"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <h3 className="font-semibold text-sm flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <span className="w-1 h-4 rounded-full" style={{ backgroundColor: '#FF3B30' }}></span>
              角标
            </h3>
            <svg 
              className={`w-4 h-4 transition-transform duration-200 ${expandedSections.badge ? 'rotate-180' : ''}`}
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
              style={{ color: 'var(--text-secondary)' }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {expandedSections.badge && (
            <div className="p-3">
              {/* 角标网格 - 使用 flex-wrap 动态换行 */}
              <div 
                className="flex flex-wrap gap-2 justify-center"
                style={{
                  padding: '4px'
                }}
              >
                {BADGE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handleAddBadge(preset)}
                    className="w-[68px] h-[68px] rounded-xl border-2 transition-all duration-200 flex flex-col items-center justify-center gap-1 hover:shadow-md flex-shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-color)'
                    }}
                    title={preset.name}
                  >
                    {/* 角标预览 */}
                    <div 
                      className="flex items-center justify-center text-xs font-bold"
                      style={{
                        backgroundColor: preset.config.backgroundColor,
                        color: preset.config.textColor,
                        minWidth: preset.config.type === 'dot' ? '20px' : '32px',
                        height: preset.config.type === 'dot' ? '20px' : '32px',
                        fontSize: preset.config.type === 'dot' ? '0' : '12px',
                        borderRadius: preset.config.type === 'dot' ? '50%' : '16px',
                        padding: preset.config.type === 'dot' ? '0' : '0 8px'
                      }}
                    >
                      {preset.config.type === 'number' ? (preset.config.count || 0) > 99 ? '99+' : preset.config.count : 
                       preset.config.type === 'text' ? preset.config.text : ''}
                    </div>
                    <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 自定义贴图 */}
        <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border-color)' }}>
          <button
            onClick={() => setExpandedSections(prev => ({ ...prev, custom: !prev.custom }))}
            className="w-full flex items-center justify-between p-3 transition-colors duration-200 hover:bg-opacity-50"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <h3 className="font-semibold text-sm flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <span className="w-1 h-4 rounded-full" style={{ backgroundColor: '#07C160' }}></span>
              自定义
            </h3>
            <svg 
              className={`w-4 h-4 transition-transform duration-200 ${expandedSections.custom ? 'rotate-180' : ''}`}
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
              style={{ color: 'var(--text-secondary)' }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {expandedSections.custom && (
            <div className="p-3 space-y-3">
              {/* 上传自定义贴图 */}
              <div
                {...getStickerRootProps()}
                className={`
                  border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all duration-200
                  ${isStickerDragActive ? 'bg-purple-50' : ''}
                  ${isUploadingSticker ? 'opacity-50 cursor-wait' : ''}
                `}
                style={{
                  borderColor: isStickerDragActive ? 'var(--accent-color)' : 'var(--border-color)',
                  backgroundColor: isStickerDragActive ? 'rgba(147, 51, 234, 0.1)' : 'transparent'
                }}
              >
                <input {...getStickerInputProps()} disabled={isUploadingSticker} />
                <div className="space-y-1">
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {isStickerDragActive ? '松开以上传' : isUploadingSticker ? '上传中...' : '上传自定义贴图'}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>支持 PNG, JPG (最大 5MB)</p>
                </div>
              </div>

              {/* 自定义贴图列表 */}
              {customStickers.length > 0 && (
                <div>
                  <h4 
                    className="text-xs font-medium uppercase tracking-wider mb-2"
                    style={{ color: 'var(--text-tertiary)' }}
                  >
                    我的贴图 ({customStickers.length})
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    {customStickers.map((sticker) => (
                      <div key={sticker.id} className="relative group">
                        <button
                          onClick={() => handleAddCustomSticker(sticker)}
                          className="w-full aspect-square rounded-xl border overflow-hidden transition-all duration-200 hover:shadow-sm"
                          style={{ borderColor: 'var(--border-color)' }}
                          title={sticker.name}
                        >
                          <img
                            src={sticker.src}
                            alt={sticker.name}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        {/* 删除按钮 */}
                        <button
                          onClick={() => handleDeleteCustomSticker(sticker.id)}
                          className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full
                            opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                          title="删除"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {customStickers.length === 0 && !isUploadingSticker && (
                <div className="text-center py-4">
                  <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>暂无自定义贴图</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>上传图片作为贴图使用</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
