import { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { Image as KonvaImage, Transformer, Group, Rect } from 'react-konva'
import type { Layer } from '@/types/editor'
import { useEditorStore } from '@/store/editorStore'

interface EditableImageProps {
  layer: Layer
  isSelected: boolean
  onSelect: () => void
  onChange: (updates: Partial<Layer>) => void
}

// 最小尺寸限制
const MIN_SIZE = 20
// 吸附阈值（像素）
const SNAP_THRESHOLD = 10

/**
 * 可编辑图片组件
 * 支持拖拽、缩放、旋转，带有边界限制和吸附对齐
 */
export function EditableImage({ layer, isSelected, onSelect, onChange }: EditableImageProps) {
  const imageRef = useRef<any>(null)
  const trRef = useRef<any>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const canvas = useEditorStore((state) => state.canvas)

  // 加载图片
  useEffect(() => {
    if (!layer.src) return

    if (layer.image) {
      setImage(layer.image)
      return
    }

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => setImage(img)
    img.onerror = () => console.error('Failed to load image:', layer.src)
    img.src = layer.src

    return () => {
      img.onload = null
      img.onerror = null
    }
  }, [layer.src, layer.image])

  // 更新选中状态的变换器
  useEffect(() => {
    if (isSelected && trRef.current && imageRef.current) {
      trRef.current.nodes([imageRef.current])
      trRef.current.getLayer()?.batchDraw()
    }
  }, [isSelected])

  // 计算当前实际尺寸
  const dimensions = useMemo(() => ({
    width: layer.width * layer.scaleX,
    height: layer.height * layer.scaleY,
  }), [layer.width, layer.height, layer.scaleX, layer.scaleY])

  /**
   * 允许图片超出画布边界，只限制最小位置
   */
  const constrainPosition = useCallback((x: number, y: number, width: number, height: number) => {
    // 允许图片超出画布，不做边界限制
    return { x, y }
  }, [])

  /**
   * 计算吸附位置
   */
  const snapPosition = useCallback((x: number, y: number, width: number, height: number) => {
    const centerX = canvas.width / 2 - width / 2
    const centerY = canvas.height / 2 - height / 2
    
    let snappedX = x
    let snappedY = y
    let snapped = false

    // 水平中心吸附
    if (Math.abs(x - centerX) < SNAP_THRESHOLD) {
      snappedX = centerX
      snapped = true
    }
    // 垂直中心吸附
    if (Math.abs(y - centerY) < SNAP_THRESHOLD) {
      snappedY = centerY
      snapped = true
    }

    return { x: snappedX, y: snappedY, snapped }
  }, [canvas.width, canvas.height])

  /**
   * 处理拖拽开始
   */
  const handleDragStart = useCallback(() => {
    setIsDragging(true)
  }, [])

  /**
   * 处理拖拽移动
   */
  const handleDragMove = useCallback((e: any) => {
    const node = e.target
    const { x, y } = constrainPosition(node.x(), node.y(), dimensions.width, dimensions.height)
    node.x(x)
    node.y(y)
  }, [constrainPosition, dimensions])

  /**
   * 处理拖拽结束
   */
  const handleDragEnd = useCallback((e: any) => {
    const node = e.target
    const { x, y } = constrainPosition(node.x(), node.y(), dimensions.width, dimensions.height)
    onChange({ x, y })
    setIsDragging(false)
  }, [constrainPosition, dimensions, onChange])

  /**
   * 处理变换结束
   * 保持 scaleX/scaleY 比例，支持放大缩小
   */
  const handleTransformEnd = useCallback((e: any) => {
    const node = e.target
    const newScaleX = node.scaleX()
    const newScaleY = node.scaleY()

    // 限制最小缩放比例
    const minScale = MIN_SIZE / layer.width
    const clampedScaleX = Math.max(minScale, newScaleX)
    const clampedScaleY = Math.max(minScale, newScaleY)

    // 重置节点的缩放（因为我们存储在 layer 中）
    node.scaleX(1)
    node.scaleY(1)

    // 限制位置
    const newWidth = layer.width * clampedScaleX
    const newHeight = layer.height * clampedScaleY
    const { x, y } = constrainPosition(node.x(), node.y(), newWidth, newHeight)

    onChange({
      x,
      y,
      scaleX: clampedScaleX,
      scaleY: clampedScaleY,
    })
  }, [constrainPosition, onChange, layer.width, layer.height])

  if (!image) return null

  return (
    <>
      <Group>
        {/* 选中时的背景高亮 */}
        {isSelected && (
          <Rect
            x={layer.x - 4}
            y={layer.y - 4}
            width={dimensions.width + 8}
            height={dimensions.height + 8}
            fill="rgba(59, 130, 246, 0.1)"
            stroke="#3B82F6"
            strokeWidth={1}
            dash={[5, 5]}
            rotation={layer.rotation}
            offsetX={4}
            offsetY={4}
          />
        )}
        
        <KonvaImage
          ref={imageRef}
          image={image}
          x={layer.x}
          y={layer.y}
          width={layer.width}
          height={layer.height}
          scaleX={layer.scaleX}
          scaleY={layer.scaleY}
          rotation={layer.rotation}
          opacity={layer.opacity}
          draggable
          onClick={onSelect}
          onTap={onSelect}
          onDragStart={handleDragStart}
          onDragMove={handleDragMove}
          onDragEnd={handleDragEnd}
          onTransformEnd={handleTransformEnd}
          cursor={isDragging ? 'grabbing' : 'grab'}
        />
      </Group>
      
      {isSelected && (
        <Transformer
          ref={trRef}
          boundBoxFunc={(oldBox, newBox) => {
            // 限制最小尺寸
            if (newBox.width < MIN_SIZE || newBox.height < MIN_SIZE) {
              return oldBox
            }
            return newBox
          }}
          anchorStyleFunc={(anchor) => {
            // 自定义锚点样式
            anchor.cornerRadius(4)
            anchor.stroke('#3B82F6')
            anchor.strokeWidth(1)
            anchor.fill('#FFFFFF')
          }}
          anchorSize={10}
          rotateAnchorOffset={20}
          enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
        />
      )}
    </>
  )
}
