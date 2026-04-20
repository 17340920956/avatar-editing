import { useMemo, useCallback } from 'react'
import { Circle, Rect, Group, Shape } from 'react-konva'
import type { FrameConfig } from '@/types/editor'

interface FrameRendererProps {
  frame: FrameConfig
  canvasWidth: number
  canvasHeight: number
}

/**
 * 头像边框渲染组件
 * 支持纯色、渐变、阴影、双层边框等多种效果
 */
export function FrameRenderer({ frame, canvasWidth, canvasHeight }: FrameRendererProps) {
  // 使用 useMemo 缓存计算结果，避免重复计算
  const dimensions = useMemo(() => {
    const isRound = frame.borderRadius >= Math.min(canvasWidth, canvasHeight) / 2
    const minDimension = Math.min(canvasWidth, canvasHeight)
    
    // 计算外边框尺寸
    const outerRadius = minDimension / 2 - frame.width / 2
    const outerWidth = canvasWidth - frame.width * 2
    const outerHeight = canvasHeight - frame.width * 2
    
    // 计算内边框尺寸
    const innerRadius = frame.innerWidth ? outerRadius - frame.innerWidth : 0
    const innerWidth = frame.innerWidth ? outerWidth - frame.innerWidth * 2 : 0
    const innerHeight = frame.innerWidth ? outerHeight - frame.innerWidth * 2 : 0
    
    return {
      isRound,
      outerRadius,
      outerWidth,
      outerHeight,
      innerRadius,
      innerWidth,
      innerHeight,
    }
  }, [frame.borderRadius, frame.width, frame.innerWidth, canvasWidth, canvasHeight])

  const { isRound, outerRadius, outerWidth, outerHeight, innerRadius, innerWidth, innerHeight } = dimensions

  /**
   * 创建渐变填充
   * 使用 useCallback 缓存函数引用
   */
  const createGradient = useCallback((ctx: CanvasRenderingContext2D | any, width: number, height: number) => {
    if (!frame.gradient) return frame.color

    const { colors, direction } = frame.gradient
    let gradient: CanvasGradient

    // 根据方向创建不同类型的渐变
    switch (direction) {
      case 'horizontal':
        gradient = ctx.createLinearGradient(-width / 2, 0, width / 2, 0)
        break
      case 'vertical':
        gradient = ctx.createLinearGradient(0, -height / 2, 0, height / 2)
        break
      case 'diagonal':
      default:
        gradient = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2)
        break
    }

    // 均匀分布颜色停止点
    const step = 1 / (colors.length - 1)
    colors.forEach((color, i) => {
      gradient.addColorStop(i * step, color)
    })

    return gradient
  }, [frame.gradient, frame.color])

  /**
   * 渲染圆角矩形路径
   * 使用贝塞尔曲线创建平滑圆角
   */
  const renderRoundRectPath = useCallback((
    ctx: CanvasRenderingContext2D | any,
    width: number,
    height: number,
    radius: number
  ) => {
    const halfW = width / 2
    const halfH = height / 2
    const r = Math.min(radius, halfW, halfH)

    ctx.beginPath()
    ctx.moveTo(-halfW + r, -halfH)
    ctx.lineTo(halfW - r, -halfH)
    ctx.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r)
    ctx.lineTo(halfW, halfH - r)
    ctx.quadraticCurveTo(halfW, halfH, halfW - r, halfH)
    ctx.lineTo(-halfW + r, halfH)
    ctx.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r)
    ctx.lineTo(-halfW, -halfH + r)
    ctx.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH)
    ctx.closePath()
  }, [])

  /**
   * 渲染渐变边框
   * 使用 Konva Shape 自定义绘制
   */
  const renderGradientFrame = useMemo(() => {
    if (!frame.gradient) return null

    return (
      <Shape
        x={canvasWidth / 2}
        y={canvasHeight / 2}
        sceneFunc={(ctx, shape) => {
          if (isRound) {
            // 圆形边框
            ctx.beginPath()
            ctx.arc(0, 0, outerRadius, 0, Math.PI * 2)
            ctx.closePath()
          } else {
            // 圆角矩形边框
            renderRoundRectPath(ctx, outerWidth, outerHeight, frame.borderRadius)
          }
          
          ctx.strokeStyle = createGradient(ctx, outerWidth, outerHeight)
          ctx.lineWidth = frame.width
          ctx.strokeShape(shape)
        }}
        hitFunc={(ctx, shape) => {
          // 简化的点击检测区域
          ctx.beginPath()
          if (isRound) {
            ctx.arc(0, 0, outerRadius, 0, Math.PI * 2)
          } else {
            ctx.rect(-outerWidth / 2, -outerHeight / 2, outerWidth, outerHeight)
          }
          ctx.fillStrokeShape(shape)
        }}
      />
    )
  }, [frame.gradient, isRound, outerRadius, outerWidth, outerHeight, frame.borderRadius, frame.width, createGradient, renderRoundRectPath, canvasWidth, canvasHeight])

  /**
   * 准备阴影属性
   */
  const shadowProps = useMemo(() => {
    if (!frame.shadow) return {}
    return {
      shadowColor: frame.shadow.color,
      shadowBlur: frame.shadow.blur,
      shadowOffsetX: frame.shadow.offsetX,
      shadowOffsetY: frame.shadow.offsetY,
    }
  }, [frame.shadow])

  // 根据形状类型选择组件
  const OuterShape = isRound ? Circle : Rect

  return (
    <Group>
      {/* 主边框 */}
      {frame.gradient ? (
        renderGradientFrame
      ) : (
        <OuterShape
          x={canvasWidth / 2}
          y={canvasHeight / 2}
          radius={isRound ? outerRadius : undefined}
          width={!isRound ? outerWidth : undefined}
          height={!isRound ? outerHeight : undefined}
          offsetX={!isRound ? outerWidth / 2 : undefined}
          offsetY={!isRound ? outerHeight / 2 : undefined}
          stroke={frame.color}
          strokeWidth={frame.width}
          cornerRadius={!isRound ? frame.borderRadius : undefined}
          fillEnabled={false}
          perfectDrawEnabled={false}
          {...shadowProps}
        />
      )}

      {/* 内边框（双层效果） */}
      {frame.innerWidth && frame.innerColor && (
        <OuterShape
          x={canvasWidth / 2}
          y={canvasHeight / 2}
          radius={isRound ? innerRadius : undefined}
          width={!isRound ? innerWidth : undefined}
          height={!isRound ? innerHeight : undefined}
          offsetX={!isRound ? innerWidth / 2 : undefined}
          offsetY={!isRound ? innerHeight / 2 : undefined}
          stroke={frame.innerColor}
          strokeWidth={frame.innerWidth}
          cornerRadius={!isRound ? Math.max(0, frame.borderRadius - frame.width) : undefined}
          fillEnabled={false}
          perfectDrawEnabled={false}
        />
      )}
    </Group>
  )
}
