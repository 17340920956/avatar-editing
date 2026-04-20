import { useCallback } from 'react'
import { useEditorStore } from '@/store/editorStore'

export function useBackgroundRemoval() {
  const updateLayer = useEditorStore((state) => state.updateLayer)
  const layers = useEditorStore((state) => state.layers)
  const selectedId = useEditorStore((state) => state.selectedId)

  const removeBackground = useCallback(async () => {
    const layer = layers.find((l) => l.id === selectedId)
    if (!layer || !layer.image) {
      throw new Error('No image selected')
    }

    const canvas = document.createElement('canvas')
    canvas.width = layer.image.width
    canvas.height = layer.image.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Failed to get canvas context')

    ctx.drawImage(layer.image, 0, 0)
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]

      const brightness = (r + g + b) / 3
      const isWhiteOrLight = r > 200 && g > 200 && b > 200
      const isSimilarColor =
        Math.abs(r - g) < 30 && Math.abs(g - b) < 30 && Math.abs(r - b) < 30

      if (isWhiteOrLight && isSimilarColor) {
        data[i + 3] = 0
      } else if (brightness > 180 && isSimilarColor) {
        const alpha = Math.max(0, 255 - (brightness - 180) * 5)
        data[i + 3] = alpha
      }
    }

    ctx.putImageData(imageData, 0, 0)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png')
    })

    if (!blob) throw new Error('Failed to export image')

    const url = URL.createObjectURL(blob)
    const img = new globalThis.Image()
    img.onload = () => {
      updateLayer(layer.id, {
        src: url,
        image: img,
      })
      URL.revokeObjectURL(url)
    }
    img.src = url

    return blob
  }, [layers, selectedId, updateLayer])

  return { removeBackground }
}
