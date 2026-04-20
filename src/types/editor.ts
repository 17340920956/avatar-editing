/**
 * 二维坐标点类型
 * 用于表示画布上的位置
 */
export interface Point {
  x: number
  y: number
}

/**
 * 尺寸类型
 * 用于表示宽高
 */
export interface Size {
  width: number
  height: number
}

/**
 * 角标类型
 */
export type BadgeType = 'none' | 'dot' | 'number' | 'text' | 'icon'

/**
 * 角标配置
 */
export interface BadgeConfig {
  // 角标类型
  type: BadgeType
  // 显示文本或数字
  text?: string
  count?: number
  // 背景色
  backgroundColor: string
  // 文字色
  textColor: string
  // 图标（可选）
  icon?: string
}

/**
 * 图层类型
 * 定义了编辑器中所有可编辑元素的结构
 */
export interface Layer {
  // 唯一标识符
  id: string
  // 图层类型：图片、贴纸、边框、文字、角标
  type: 'image' | 'sticker' | 'frame' | 'text' | 'badge'
  // X坐标
  x: number
  // Y坐标
  y: number
  // 宽度
  width: number
  // 高度
  height: number
  // 旋转角度（0-360度）
  rotation: number
  // X轴缩放比例
  scaleX: number
  // Y轴缩放比例
  scaleY: number
  // 透明度（0-1）
  opacity: number
  // 是否可见
  visible: boolean
  // 图片源URL（可选）
  src?: string
  // 图片对象（可选）
  image?: HTMLImageElement
  // 角标配置（仅当type为badge时有效）
  badge?: BadgeConfig
  // 图层层级（用于排序）
  zIndex: number
}

/**
 * 边框配置类型
 * 定义了头像边框的样式和属性
 */
export interface FrameConfig {
  // 边框唯一ID
  id: string
  // 边框名称
  name: string
  // 边框类型：纯色、渐变、图案、图片
  type: 'solid' | 'gradient' | 'pattern' | 'image'
  // 边框宽度（像素）
  width: number
  // 边框颜色
  color: string
  // 内边框宽度（用于双层边框，可选）
  innerWidth?: number
  // 内边框颜色（用于双层边框，可选）
  innerColor?: string
  // 渐变配置（可选）
  gradient?: {
    // 渐变颜色数组
    colors: string[]
    // 渐变方向：水平、垂直、对角线
    direction: 'horizontal' | 'vertical' | 'diagonal'
  }
  // 圆角半径
  borderRadius: number
  // 阴影配置（可选）
  shadow?: {
    // 阴影颜色
    color: string
    // 阴影模糊度
    blur: number
    // 阴影X偏移
    offsetX: number
    // 阴影Y偏移
    offsetY: number
  }
}

/**
 * 贴纸配置类型
 * 定义了贴纸资源的元数据
 */
export interface StickerConfig {
  // 贴纸唯一ID
  id: string
  // 贴纸名称
  name: string
  // 贴纸分类
  category: string
  // 加密资源路径（用于防爬）
  encryptedPath: string
}

/**
 * 画布配置类型
 * 定义了编辑器画布的全局设置
 */
export interface CanvasConfig {
  // 画布宽度
  width: number
  // 画布高度
  height: number
  // 画布背景颜色
  backgroundColor: string
  // 裁剪类型：无裁剪、圆形裁剪、圆角裁剪
  clipType: 'none' | 'circle' | 'rounded'
  // 裁剪圆角半径（仅当clipType为rounded时有效，可选）
  clipRadius?: number
}

/**
 * 编辑器状态类型（历史记录用）
 * 存储编辑器的完整状态快照
 */
export interface EditorState {
  // 画布配置
  canvas: CanvasConfig
  // 图层列表
  layers: Layer[]
  // 当前选中的图层ID
  selectedId: string | null
  // 历史记录数组（自引用）
  history: EditorState[]
  // 当前历史记录索引
  historyIndex: number
}

/**
 * 编辑器操作类型
 * 定义了所有可执行的编辑器操作（用于状态管理）
 */
export type ActionType =
  // 添加图层操作
  | { type: 'ADD_LAYER'; payload: Layer }
  // 删除图层操作
  | { type: 'REMOVE_LAYER'; payload: string }
  // 更新图层操作
  | { type: 'UPDATE_LAYER'; payload: { id: string; updates: Partial<Layer> } }
  // 选中图层操作
  | { type: 'SELECT_LAYER'; payload: string | null }
  // 重新排序图层操作
  | { type: 'REORDER_LAYERS'; payload: { from: number; to: number } }
  // 设置画布配置操作
  | { type: 'SET_CANVAS'; payload: Partial<CanvasConfig> }
  // 撤销操作
  | { type: 'UNDO' }
  // 重做操作
  | { type: 'REDO' }
