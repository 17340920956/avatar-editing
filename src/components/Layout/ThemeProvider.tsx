import { useEffect } from 'react'
import { useEditorStore, type ThemeMode } from '@/store/editorStore'

/**
 * 主题提供者组件
 * 根据当前主题模式应用相应的 CSS 类
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useEditorStore((state) => state.theme)

  useEffect(() => {
    const root = document.documentElement
    
    // 移除所有主题类
    root.classList.remove('theme-light', 'theme-dark', 'theme-eye-care')
    
    // 添加当前主题类
    root.classList.add(`theme-${theme.mode}`)
    
    // 设置 CSS 变量
    const themes: Record<ThemeMode, Record<string, string>> = {
      light: {
        '--bg-primary': '#f5f7fa',
        '--bg-secondary': '#ffffff',
        '--bg-tertiary': '#f0f2f5',
        '--text-primary': '#1a1a1a',
        '--text-secondary': '#666666',
        '--text-tertiary': '#999999',
        '--border-color': '#e5e7eb',
        '--accent-color': '#3b82f6',
        '--accent-hover': '#2563eb',
        '--panel-bg': '#ffffff',
        '--canvas-bg': '#f0f2f5',
      },
      dark: {
        '--bg-primary': '#0f0f0f',
        '--bg-secondary': '#1a1a1a',
        '--bg-tertiary': '#242424',
        '--text-primary': '#ffffff',
        '--text-secondary': '#b0b0b0',
        '--text-tertiary': '#808080',
        '--border-color': '#333333',
        '--accent-color': '#60a5fa',
        '--accent-hover': '#3b82f6',
        '--panel-bg': '#1a1a1a',
        '--canvas-bg': '#0f0f0f',
      },
      eyeCare: {
        '--bg-primary': '#f5f0e6',
        '--bg-secondary': '#faf6ed',
        '--bg-tertiary': '#f0ebe0',
        '--text-primary': '#5c4b37',
        '--text-secondary': '#8b7355',
        '--text-tertiary': '#a0927b',
        '--border-color': '#e5ddd0',
        '--accent-color': '#d4a574',
        '--accent-hover': '#c49464',
        '--panel-bg': '#faf6ed',
        '--canvas-bg': '#f5f0e6',
      },
    }
    
    const currentTheme = themes[theme.mode]
    Object.entries(currentTheme).forEach(([key, value]) => {
      root.style.setProperty(key, value)
    })
  }, [theme.mode])

  return <>{children}</>
}
