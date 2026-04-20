declare module 'gifuct-js' {
  export interface GIFFrame {
    dims: {
      width: number
      height: number
      top: number
      left: number
    }
    colorTable: number[]
    delay: number
    disposalType: number
    patch: Uint8ClampedArray
    pixels: number[]
    transparentIndex: number
  }

  export interface ParsedGIF {
    width: number
    height: number
    lsd: {
      width: number
      height: number
    }
    frames: GIFFrame[]
    globalColorTable: number[]
    backgroundColor: number
    loopCount: number
  }

  export function parseGIF(arrayBuffer: Uint8Array): ParsedGIF
  
  export function decompressFrames(
    gif: ParsedGIF,
    buildPatch: boolean
  ): Array<GIFFrame & { patch: Uint8ClampedArray }>
}
