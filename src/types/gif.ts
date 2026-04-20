export interface DecodedFrame {
  imageData: ImageData
  delay: number
  disposalType: number
}

export interface GifInfo {
  width: number
  height: number
  frameCount: number
  duration: number
}

export interface GifExportOptions {
  quality: number
  width: number
  height: number
  frameRate: number
}
