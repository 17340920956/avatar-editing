import { useEditorStore } from '@/store/editorStore'
import type { Layer } from '@/types/editor'

export function useSelectedLayer(): Layer | null {
  const layers = useEditorStore((state) => state.layers)
  const selectedId = useEditorStore((state) => state.selectedId)
  
  return layers.find((l) => l.id === selectedId) || null
}
