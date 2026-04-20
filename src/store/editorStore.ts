import { create } from 'zustand'
import type { Layer, CanvasConfig, FrameConfig } from '@/types/editor'

/**
 * 历史记录条目类型
 * 用于存储编辑器状态的快照，支持撤销/重做功能
 */
interface HistoryEntry {
  canvas: CanvasConfig
  layers: Layer[]
  selectedId: string | null
  activeFrame: FrameConfig | null
}

/**
 * 角标配置类型
 */
export interface BadgeConfig {
  // 是否显示角标
  enabled: boolean
  // 未读数量
  count: number
  // 背景颜色
  backgroundColor: string
  // 文字颜色
  textColor: string
}

/**
 * 主题模式类型
 */
export type ThemeMode = 'light' | 'dark' | 'eyeCare'

/**
 * 主题配置类型
 */
export interface ThemeConfig {
  // 当前主题模式
  mode: ThemeMode
  // 是否自动跟随系统
  autoFollowSystem: boolean
}

/**
 * 编辑器状态管理接口
 * 定义了所有状态和操作方法
 */
interface EditorStore {
  // 画布配置
  canvas: CanvasConfig
  // 图层列表
  layers: Layer[]
  // 当前选中的图层ID
  selectedId: string | null
  // 当前激活的边框配置
  activeFrame: FrameConfig | null
  // 角标配置
  badge: BadgeConfig
  // 主题配置
  theme: ThemeConfig
  // 历史记录数组
  history: HistoryEntry[]
  // 当前历史记录索引
  historyIndex: number
  // 添加图层
  addLayer: (layer: Layer) => void
  // 设置或替换图片图层（限制只能有一张图片）
  setImageLayer: (layer: Layer) => void
  // 删除图层
  removeLayer: (id: string) => void
  // 更新图层属性
  updateLayer: (id: string, updates: Partial<Layer>) => void
  // 选中图层
  selectLayer: (id: string | null) => void
  // 重新排序图层
  reorderLayers: (from: number, to: number) => void
  // 设置画布配置
  setCanvas: (config: Partial<CanvasConfig>) => void
  // 设置激活的边框
  setActiveFrame: (frame: FrameConfig | null) => void
  // 设置角标配置
  setBadge: (config: Partial<BadgeConfig>) => void
  // 设置主题配置
  setTheme: (config: Partial<ThemeConfig>) => void
  // 撤销操作
  undo: () => void
  // 重做操作
  redo: () => void
  // 保存当前状态到历史记录
  saveToHistory: () => void
}

// 编辑器初始状态
const initialState: Omit<
  EditorStore,
  | 'history'
  | 'historyIndex'
  | 'addLayer'
  | 'setImageLayer'
  | 'removeLayer'
  | 'updateLayer'
  | 'selectLayer'
  | 'reorderLayers'
  | 'setCanvas'
  | 'setActiveFrame'
  | 'setBadge'
  | 'setTheme'
  | 'undo'
  | 'redo'
  | 'saveToHistory'
> = {
  canvas: {
    width: 512,
    height: 512,
    backgroundColor: '#ffffff',
    clipType: 'circle',
  },
  layers: [],
  selectedId: null,
  activeFrame: null,
  badge: {
    enabled: false,
    count: 0,
    backgroundColor: '#EF4444',
    textColor: '#FFFFFF',
  },
  theme: {
    mode: 'light',
    autoFollowSystem: false,
  },
}

/**
 * 编辑器状态管理
 * 使用 Zustand 进行全局状态管理，支持撤销/重做功能
 */
export const useEditorStore = create<EditorStore>()((set, get) => ({
  ...initialState,
  history: [],
  historyIndex: -1,

  /**
   * 保存当前状态到历史记录
   * 在执行重要操作前调用，用于支持撤销
   */
  saveToHistory: () => {
    const { history, historyIndex, canvas, layers, selectedId, activeFrame } = get()
    // 截断当前索引之后的历史记录
    const newHistory = history.slice(0, historyIndex + 1)
    // 添加新的状态快照
    newHistory.push({
      canvas: { ...canvas },
      layers: layers.map((l) => ({ ...l })),
      selectedId,
      activeFrame: activeFrame ? { ...activeFrame } : null,
    })
    set({
      history: newHistory,
      historyIndex: newHistory.length - 1,
    })
  },

  /**
   * 添加新图层
   * @param layer - 要添加的图层对象
   */
  addLayer: (layer) =>
    set((state) => ({
      layers: [...state.layers, { ...layer }],
      selectedId: layer.id,
    })),

  /**
   * 设置或替换图片图层
   * 限制只能有一张图片，新图片会替换旧的
   * @param layer - 图片图层对象
   */
  setImageLayer: (layer) =>
    set((state) => {
      // 过滤掉所有现有的图片图层
      const filteredLayers = state.layers.filter((l) => l.type !== 'image')
      // 添加新的图片图层到最底层
      return {
        layers: [{ ...layer, zIndex: 0 }, ...filteredLayers],
        selectedId: layer.id,
      }
    }),

  /**
   * 删除指定图层
   * @param id - 要删除的图层ID
   */
  removeLayer: (id) =>
    set((state) => ({
      layers: state.layers.filter((l) => l.id !== id),
      selectedId: state.selectedId === id ? null : state.selectedId,
    })),

  /**
   * 更新图层属性
   * @param id - 图层ID
   * @param updates - 要更新的属性
   */
  updateLayer: (id, updates) =>
    set((state) => ({
      layers: state.layers.map((l) =>
        l.id === id ? { ...l, ...updates } : l
      ),
    })),

  /**
   * 选中指定图层
   * @param id - 图层ID，null表示取消选中
   */
  selectLayer: (id) =>
    set(() => ({
      selectedId: id,
    })),

  /**
   * 重新排序图层
   * @param from - 原位置索引
   * @param to - 目标位置索引
   */
  reorderLayers: (from, to) =>
    set((state) => {
      const newLayers = [...state.layers]
      const [moved] = newLayers.splice(from, 1)
      newLayers.splice(to, 0, moved)
      return { layers: newLayers }
    }),

  /**
   * 设置画布配置
   * @param config - 画布配置更新对象
   */
  setCanvas: (config) =>
    set((state) => ({
      canvas: { ...state.canvas, ...config },
    })),

  /**
   * 设置激活的边框
   * @param frame - 边框配置，null表示取消边框
   */
  setActiveFrame: (frame) =>
    set(() => ({
      activeFrame: frame ? { ...frame } : null,
    })),

  /**
   * 设置角标配置
   * @param config - 角标配置更新对象
   */
  setBadge: (config) =>
    set((state) => ({
      badge: { ...state.badge, ...config },
    })),

  /**
   * 设置主题配置
   * @param config - 主题配置更新对象
   */
  setTheme: (config) =>
    set((state) => ({
      theme: { ...state.theme, ...config },
    })),

  /**
   * 撤销操作
   * 恢复到上一个历史状态
   */
  undo: () =>
    set((state) => {
      if (state.historyIndex > 0) {
        const newIndex = state.historyIndex - 1
        const prev = state.history[newIndex]
        return {
          historyIndex: newIndex,
          canvas: { ...prev.canvas },
          layers: [...prev.layers],
          selectedId: prev.selectedId,
          activeFrame: prev.activeFrame ? { ...prev.activeFrame } : null,
        }
      }
      return state
    }),

  /**
   * 重做操作
   * 恢复到下一个历史状态
   */
  redo: () =>
    set((state) => {
      if (state.historyIndex < state.history.length - 1) {
        const newIndex = state.historyIndex + 1
        const next = state.history[newIndex]
        return {
          historyIndex: newIndex,
          canvas: { ...next.canvas },
          layers: [...next.layers],
          selectedId: next.selectedId,
          activeFrame: next.activeFrame ? { ...next.activeFrame } : null,
        }
      }
      return state
    }),
}))
