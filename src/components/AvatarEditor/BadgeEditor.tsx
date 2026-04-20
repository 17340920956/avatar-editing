import { Group, Circle, Text, Rect } from 'react-konva'
import type { Layer } from '@/types/editor'

interface BadgeEditorProps {
  layer: Layer
  isSelected: boolean
  onSelect: () => void
  onChange: (updates: Partial<Layer>) => void
}

export function BadgeEditor({ layer, isSelected, onSelect, onChange }: BadgeEditorProps) {
  const badge = layer.badge
  if (!badge) return null

  const size = Math.min(layer.width, layer.height)
  const centerX = layer.width / 2
  const centerY = layer.height / 2

  // 获取显示文本
  const getDisplayText = () => {
    if (badge.type === 'number') {
      const count = badge.count || 0
      if (count === 0) return ''
      if (count > 99) return '99+'
      return String(count)
    }
    if (badge.type === 'text') {
      return badge.text || ''
    }
    return ''
  }

  const displayText = getDisplayText()
  const textLength = displayText.length

  // 手机未读消息角标设计
  // 参考 iOS/Android/微信/QQ 设计规范
  const getBadgeStyle = () => {
    // 纯红点模式（微信/QQ 消息提醒小圆点）
    if (badge.type === 'dot' || textLength === 0) {
      return {
        width: size * 0.35,
        height: size * 0.35,
        radius: size * 0.175,
        fontSize: 0,
        isCircle: true
      }
    }

    // 单个字符：正圆
    if (textLength === 1) {
      return {
        width: size * 0.7,
        height: size * 0.7,
        radius: size * 0.35,
        fontSize: size * 0.4,
        isCircle: true
      }
    }

    // 两个字符：椭圆
    if (textLength === 2) {
      return {
        width: size * 0.85,
        height: size * 0.6,
        radius: size * 0.3,
        fontSize: size * 0.35,
        isCircle: false
      }
    }

    // 三个字符及以上：长胶囊
    return {
      width: size * 0.9,
      height: size * 0.5,
      radius: size * 0.25,
      fontSize: size * 0.28,
      isCircle: false
    }
  }

  const style = getBadgeStyle()

  return (
    <Group
      x={layer.x}
      y={layer.y}
      rotation={layer.rotation}
      scaleX={layer.scaleX}
      scaleY={layer.scaleY}
      opacity={layer.opacity}
      onClick={onSelect}
      onTap={onSelect}
      draggable={isSelected}
      onDragMove={(e) => {
        onChange({
          x: e.target.x(),
          y: e.target.y(),
        })
      }}
      onDragEnd={(e) => {
        onChange({
          x: e.target.x(),
          y: e.target.y(),
        })
      }}
      onMouseEnter={(e) => {
        const stage = e.target.getStage()
        if (stage && stage.container()) {
          stage.container().style.cursor = 'move'
        }
      }}
      onMouseLeave={(e) => {
        const stage = e.target.getStage()
        if (stage && stage.container()) {
          stage.container().style.cursor = 'default'
        }
      }}
    >
      {/* 选中框 */}
      {isSelected && (
        <Rect
          x={0}
          y={0}
          width={layer.width}
          height={layer.height}
          stroke="#4A90D9"
          strokeWidth={2 / layer.scaleX}
          dash={[5 / layer.scaleX, 5 / layer.scaleY]}
          opacity={0.4}
        />
      )}

      {/* 角标主体 */}
      {style.isCircle ? (
        // 圆形角标（纯红点或单数字）
        <>
          {/* 主背景 */}
          <Circle
            x={centerX}
            y={centerY}
            radius={style.radius}
            fill={badge.backgroundColor}
            shadowColor="rgba(0,0,0,0.2)"
            shadowBlur={3}
            shadowOffsetX={0}
            shadowOffsetY={1}
          />
          {/* 内阴影效果 - 模拟手机角标的立体感 */}
          <Circle
            x={centerX}
            y={centerY}
            radius={style.radius}
            stroke="rgba(0,0,0,0.1)"
            strokeWidth={1}
          />
        </>
      ) : (
        // 圆角矩形角标（多数字或文字）
        <>
          {/* 主背景 */}
          <Rect
            x={centerX - style.width / 2}
            y={centerY - style.height / 2}
            width={style.width}
            height={style.height}
            cornerRadius={style.height / 2}
            fill={badge.backgroundColor}
            shadowColor="rgba(0,0,0,0.2)"
            shadowBlur={3}
            shadowOffsetX={0}
            shadowOffsetY={1}
          />
          {/* 内阴影效果 */}
          <Rect
            x={centerX - style.width / 2}
            y={centerY - style.height / 2}
            width={style.width}
            height={style.height}
            cornerRadius={style.height / 2}
            stroke="rgba(0,0,0,0.1)"
            strokeWidth={1}
          />
        </>
      )}

      {/* 文字内容 */}
      {displayText && style.fontSize > 0 && (
        <Text
          x={centerX - style.width / 2}
          y={centerY - style.height / 2}
          width={style.width}
          height={style.height}
          text={displayText}
          fontSize={style.fontSize}
          fontStyle="bold"
          fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
          fill={badge.textColor}
          align="center"
          verticalAlign="middle"
        />
      )}
    </Group>
  )
}
