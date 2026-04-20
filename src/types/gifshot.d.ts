declare module 'gifshot' {
  interface CreateGIFOptions {
    images: string[]
    gifWidth?: number
    gifHeight?: number
    interval?: number
    loop?: boolean
    numFrames?: number
    frameDuration?: number
    fontWeight?: string
    fontSize?: string
    fontFamily?: string
    fontColor?: string
    textAlign?: string
    textBaseline?: string
    sampleInterval?: number
    numWorkers?: number
    savingCallback?: (progress: number) => void
  }

  interface CreateGIFResult {
    image: string
    error: boolean
    errorCode?: string
    errorMsg?: string
  }

  export function createGIF(
    options: CreateGIFOptions,
    callback: (result: CreateGIFResult) => void
  ): void

  export function takeSnap(
    options: CreateGIFOptions,
    callback: (result: CreateGIFResult) => void
  ): void
}
