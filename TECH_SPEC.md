# 图片编辑工具 - 完整技术方案 (Tech Spec)

> 版本：v1.0 | 日期：2026-04-16 | 状态：待评审

---

## 一、整体技术架构（分层设计）

```
┌─────────────────────────────────────────────────────────────────┐
│                        Presentation Layer                        │
│  React 18 + TypeScript + TailwindCSS + Radix UI (Headless)      │
│  ├── 画布编辑器 (Canvas Editor)                                  │
│  ├── 工具栏面板 (Toolbar Panel)                                  │
│  ├── 属性面板 (Properties Panel)                                 │
│  └── 登录/认证界面 (Auth UI)                                     │
├─────────────────────────────────────────────────────────────────┤
│                       Application Layer                          │
│  ├── Zustand (全局状态管理)                                      │
│  ├── React Router (路由)                                        │
│  ├── @tanstack/react-query (数据请求)                           │
│  └── Supabase Auth (认证服务)                                   │
├─────────────────────────────────────────────────────────────────┤
│                     Canvas Engine Layer                          │
│  ├── Konva.js (核心渲染引擎 - 静态图/头像编辑)                   │
│  ├── fabric.js (备选 - 复杂图层操作)                             │
│  └── Custom Canvas Renderer (动图/GIF 渲染)                      │
├─────────────────────────────────────────────────────────────────┤
│                    Web Worker Layer                              │
│  ├── gif.worker.js (GIF 编码/解码)                               │
│  ├── ai-inference.worker.js (AI 模型推理)                        │
│  └── image-process.worker.js (批量图像处理)                      │
├─────────────────────────────────────────────────────────────────┤
│                    AI Inference Layer                            │
│  ├── ONNX Runtime Web (推理引擎)                                 │
│  ├── MODNet (去背景模型 - 性能优先)                              │
│  └── U²-Net (高精度抠图 - 质量优先)                              │
├─────────────────────────────────────────────────────────────────┤
│                    Security Layer                                │
│  ├── AES-256-GCM (资源加密)                                      │
│  ├── Dynamic Token Auth (动态令牌)                               │
│  ├── Chunked Resource Loading (分片加载)                          │
│  └── Canvas.toBlob() (防原图泄露)                                │
├─────────────────────────────────────────────────────────────────┤
│                      Storage Layer                               │
│  ├── IndexedDB (本地图片缓存)                                    │
│  ├── FileSystem API (本地文件保存)                               │
│  └── localStorage (用户配置/偏好)                                │
└─────────────────────────────────────────────────────────────────┘
```

---

## 二、技术选型及理由

### 2.1 前端框架

| 技术 | 版本 | 选择理由 |
|------|------|----------|
| **React 18** | 18.x | Concurrent Mode 支持 UI 响应性优化；生态最成熟；Konva.js 有官方 React 绑定 |
| **TypeScript 5** | 5.x | 类型安全，减少运行时错误；大型项目必备 |
| **Vite 5** | 5.x | 开发速度快；HMR 优秀；支持 WASM/Web Worker 开箱即用 |
| **Next.js 14** | 14.x (App Router) | SSR 首屏加载；图片优化 API；SEO 友好 |

**最终选型：React 18 + Vite + TypeScript**

理由：
- 项目以客户端处理为主，不需要 SSR，Vite 更轻量
- Konva.js 与 React 生态集成更好（react-konva）
- 构建产物更小，首屏加载更快

### 2.2 Canvas 渲染引擎

| 方案 | 优势 | 劣势 | 适用场景 |
|------|------|------|----------|
| **Konva.js** | 声明式 API；react-konva 集成好；性能好；支持滤镜 | 复杂路径操作不如 fabric | 头像编辑、贴图、边框 |
| **Fabric.js** | 功能全面；对象模型强；路径操作好 | API 较重；与 React 集成差 | 专业级编辑器 |
| **原生 Canvas** | 完全控制；极致性能 | 开发成本高；需自研图层系统 | 动图渲染、AI 处理 |

**最终选型：Konva.js + react-konva（头像编辑）+ 原生 Canvas（动图/AI）**

理由：
- 头像编辑以简单操作为主（裁剪/旋转/缩放/贴图），Konva 足够
- react-konva 提供声明式 API，代码更简洁
- 动图处理和 AI 抠图需要逐像素操作，必须用原生 Canvas

### 2.3 状态管理

| 方案 | 优势 | 劣势 |
|------|------|------|
| **Zustand** | 轻量（~1KB）；无 boilerplate；支持 immer | 生态较小 |
| Redux Toolkit | 生态成熟；DevTools 强大 | boilerplate 重 |
| Jotai | 原子化状态；React 18 兼容好 | 复杂状态管理稍弱 |

**最终选型：Zustand + immer middleware**

理由：
- 项目状态以编辑器状态为主（图层列表/选中对象/历史栈），Zustand 完全足够
- immer 支持不可变更新，避免 Konva 重新渲染问题

### 2.4 动图处理

| 功能 | 库 | 版本 | 理由 |
|------|-----|------|------|
| GIF 解码 | **gifuct-js** | latest | 纯 JS 解码；支持 LZW 解压缩；可输出 ImageData |
| WebP 解码 | **@jsquash/webp** | latest | WASM 实现；支持动画 WebP 解码 |
| GIF 编码 | **gif.js** | 0.2.0 | 支持 Web Worker；可配置质量/帧率 |
| 视频/GIF 编码 | **ffmpeg.wasm** | 0.12.x | 全格式支持；WASM 实现；性能较好 |

### 2.5 AI 推理引擎

| 方案 | 优势 | 劣势 | 适用场景 |
|------|------|------|----------|
| **ONNX Runtime Web** | 模型兼容性好；WASM/WebGL/WebGPU 后端 | 生态较新 | MODNet/U²-Net |
| TensorFlow.js | 生态成熟；预训练模型多 | 模型转换复杂；体积大 | 已有 TF 模型 |

**最终选型：ONNX Runtime Web + MODNet**

理由：
- MODNet 模型已转 ONNX 格式（~2.3MB）
- ONNX Runtime 支持 WASM（CPU）和 WebGL/WebGPU（GPU）后端
- 模型体积小，懒加载友好

### 2.6 认证方案

| 方案 | 优势 | 劣势 |
|------|------|------|
| **Supabase Auth** | 开源；支持邮箱+OAuth；免费额度高 | 需自建实例 |
| Firebase Auth | 开箱即用；SDK 成熟 | 数据在 Google 云端 |

**最终选型：Supabase Auth**

理由：
- 强调隐私安全，Supabase 可自建
- 支持邮箱 + Google + GitHub OAuth
- 与零图片存储策略兼容（仅存配置）

---

## 三、模块实现方案

### 3.1 头像编辑模块

#### 技术栈
```
react-konva + konva + zustand + immer
```

#### 实现步骤

**Step 1: 画布初始化**
```typescript
// store/editorStore.ts
interface EditorState {
  canvas: {
    width: number;
    height: number;
    backgroundColor: string;
  };
  layers: Layer[];
  selectedId: string | null;
  history: HistoryEntry[];
  historyIndex: number;
}

export const useEditorStore = create<EditorState>()(
  persist(
    immer((set) => ({
      canvas: { width: 512, height: 512, backgroundColor: '#ffffff' },
      layers: [],
      selectedId: null,
      history: [],
      historyIndex: -1,
    })),
    { name: 'avatar-editor-config' }
  )
);
```

**Step 2: 圆形裁剪实现**
```typescript
// components/AvatarEditor/CircularClip.tsx
import { Rect, Layer } from 'react-konva';

const CircularClip = ({ radius, center }: { radius: number; center: Point }) => {
  return (
    <Layer>
      <Circle
        x={center.x}
        y={center.y}
        radius={radius}
        fill="transparent"
        stroke="#000"
        strokeWidth={2}
        dash={[5, 5]}
        draggable={false}
      />
    </Layer>
  );
};
```

**Step 3: 图片旋转/缩放/拖拽**
```typescript
// components/AvatarEditor/EditableImage.tsx
import { Image, Transformer } from 'react-konva';
import { useImage } from 'react-konva';

const EditableImage = ({ imageProps }: ImageProps) => {
  const image = useImage(imageProps.src);
  const shapeRef = useRef<Konva.Image>(null);
  const trRef = useRef<Konva.Transformer>(null);

  useEffect(() => {
    if (selected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [selected]);

  return (
    <>
      <Image
        ref={shapeRef}
        image={image}
        draggable
        onDragEnd={handleDragEnd}
        onTransformEnd={handleTransformEnd}
      />
      {selected && <Transformer ref={trRef} />}
    </>
  );
};
```

**Step 4: 边框（Frame）系统**
```typescript
// components/AvatarEditor/FrameManager.tsx
interface Frame {
  id: string;
  type: 'solid' | 'gradient' | 'pattern' | 'image';
  width: number;
  color: string;
  borderRadius: number;
  shadow?: ShadowConfig;
}

// 渲染逻辑
const FrameRenderer = ({ frame, innerSize }: FrameRendererProps) => {
  return (
    <Rect
      width={innerSize + frame.width * 2}
      height={innerSize + frame.width * 2}
      fill={frame.type === 'solid' ? frame.color : undefined}
      linearGradient={frame.type === 'gradient' ? frame.gradient : undefined}
      cornerRadius={frame.borderRadius}
      shadowColor={frame.shadow?.color}
      shadowBlur={frame.shadow?.blur}
    />
  );
};
```

**Step 5: 贴图（Sticker）系统**
```typescript
// components/AvatarEditor/StickerManager.tsx
const StickerManager = () => {
  const addSticker = async (stickerId: string) => {
    // 分片加载 + 解密
    const chunks = await loadStickerChunks(stickerId);
    const decrypted = await decryptResource(chunks, getAuthToken());
    
    useEditorStore.getState().layers.push({
      id: generateId(),
      type: 'sticker',
      image: decrypted,
      x: 100,
      y: 100,
      scale: { x: 1, y: 1 },
      rotation: 0,
    });
  };
  
  return <StickerGrid onSelect={addSticker} />;
};
```

#### 实时预览实现
```typescript
// hooks/useRealtimePreview.ts
export const useRealtimePreview = () => {
  const stageRef = useRef<Konva.Stage>(null);
  
  const exportPreview = useCallback(() => {
    if (!stageRef.current) return null;
    
    // 使用 toBlob 避免原图暴露
    return new Promise<Blob>((resolve) => {
      stageRef.current?.toBlob((blob) => {
        resolve(blob);
      }, { mimeType: 'image/png' });
    });
  }, []);
  
  return { stageRef, exportPreview };
};
```

---

### 3.2 动图处理模块

#### 技术栈
```
gifuct-js (解码) + gif.js (编码) + Web Worker + OffscreenCanvas
```

#### 实现步骤

**Step 1: GIF 解码（Web Worker）**
```typescript
// workers/gif-decoder.worker.ts
import { parseGIF, decompressFrames, ParsedFrame } from 'gifuct-js';

interface DecodedFrame {
  imageData: ImageData;
  delay: number;
  disposalType: number;
}

self.onmessage = async (e: MessageEvent<{ buffer: ArrayBuffer }>) => {
  const { buffer } = e.data;
  
  try {
    const gif = parseGIF(buffer);
    const frames = decompressFrames(gif, true);
    
    const decodedFrames: DecodedFrame[] = frames.map((frame: ParsedFrame) => ({
      imageData: new ImageData(
        new Uint8ClampedArray(frame.patch),
        gif.lsd.width,
        gif.lsd.height
      ),
      delay: frame.delay || 100,
      disposalType: frame.disposalType,
    }));
    
    self.postMessage({
      type: 'DECODE_SUCCESS',
      frames: decodedFrames,
      width: gif.lsd.width,
      height: gif.lsd.height,
    });
  } catch (error) {
    self.postMessage({ type: 'DECODE_ERROR', error });
  }
};
```

**Step 2: 拆帧渲染**
```typescript
// components/GifEditor/FramePreview.tsx
const FramePreview = ({ frames }: { frames: DecodedFrame[] }) => {
  const canvasRefs = useRef<HTMLCanvasElement[]>([]);
  
  useEffect(() => {
    frames.forEach((frame, index) => {
      const canvas = canvasRefs.current[index];
      if (!canvas) return;
      
      // 使用 OffscreenCanvas 提升性能
      const offscreen = canvas.transferControlToOffscreen();
      offscreen.width = frame.imageData.width;
      offscreen.height = frame.imageData.height;
      
      const ctx = offscreen.getContext('2d');
      ctx?.putImageData(frame.imageData, 0, 0);
    });
  }, [frames]);
  
  return (
    <div className="frame-grid">
      {frames.map((_, i) => (
        <canvas
          key={i}
          ref={(el) => (canvasRefs.current[i] = el!)}
          width={frames[0]?.imageData.width}
          height={frames[0]?.imageData.height}
        />
      ))}
    </div>
  );
};
```

**Step 3: 插入静态帧**
```typescript
// store/gifStore.ts
interface GifState {
  frames: DecodedFrame[];
  insertStaticFrame: (imageData: ImageData, position: number) => void;
  removeFrame: (index: number) => void;
  reorderFrames: (from: number, to: number) => void;
}

export const useGifStore = create<GifState>()((set) => ({
  frames: [],
  insertStaticFrame: (imageData, position) =>
    set((state) => ({
      frames: [
        ...state.frames.slice(0, position),
        { imageData, delay: 100, disposalType: 2 },
        ...state.frames.slice(position),
      ],
    })),
  removeFrame: (index) =>
    set((state) => ({
      frames: state.frames.filter((_, i) => i !== index),
    })),
  reorderFrames: (from, to) =>
    set((state) => {
      const newFrames = [...state.frames];
      const [moved] = newFrames.splice(from, 1);
      newFrames.splice(to, 0, moved);
      return { frames: newFrames };
    }),
}));
```

**Step 4: GIF 编码（Web Worker）**
```typescript
// workers/gif-encoder.worker.ts
import GIF from 'gif.js';

self.onmessage = async (
  e: MessageEvent<{ frames: DecodedFrame[]; options: GifOptions }>
) => {
  const { frames, options } = e.data;
  
  const gif = new GIF({
    workers: 2,
    quality: options.quality || 10,
    width: options.width,
    height: options.height,
    workerScript: '/gif.worker.js',
  });
  
  frames.forEach((frame) => {
    gif.addFrame(frame.imageData, { delay: frame.delay });
  });
  
  gif.on('finished', (blob: Blob) => {
    self.postMessage({ type: 'ENCODE_SUCCESS', blob });
  });
  
  gif.on('progress', (progress: number) => {
    self.postMessage({ type: 'ENCODE_PROGRESS', progress });
  });
  
  gif.render();
};
```

**Step 5: WebP 动图支持（ffmpeg.wasm）**
```typescript
// services/webpHandler.ts
import { createFFmpeg, fetchFile } from '@ffmpeg/ffmpeg';

const ffmpeg = createFFmpeg({ log: false });

export const decodeWebP = async (buffer: ArrayBuffer): Promise<DecodedFrame[]> => {
  if (!ffmpeg.isLoaded()) await ffmpeg.load();
  
  ffmpeg.FS('writeFile', 'input.webp', new Uint8Array(buffer));
  await ffmpeg.run('-i', 'input.webp', 'frame_%04d.png');
  
  const files = ffmpeg.FS('readdir', '/').filter((f) => f.startsWith('frame_'));
  
  const frames = await Promise.all(
    files.map(async (file) => {
      const data = ffmpeg.FS('readFile', file);
      const blob = new Blob([data], { type: 'image/png' });
      const bitmap = await createImageBitmap(blob);
      
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(bitmap, 0, 0);
      
      return {
        imageData: ctx!.getImageData(0, 0, bitmap.width, bitmap.height),
        delay: 100,
        disposalType: 2,
      };
    })
  );
  
  return frames;
};
```

---

### 3.3 AI 抠图模块

#### 技术栈
```
@mediapipe/tasks-vision + ONNX Runtime Web + MODNet ONNX Model
```

#### 实现步骤

**Step 1: 模型懒加载**
```typescript
// services/aiService.ts
import * as ort from 'onnxruntime-web';

class AIService {
  private session: ort.InferenceSession | null = null;
  private isLoading = false;
  
  async loadModel() {
    if (this.session) return this.session;
    if (this.isLoading) {
      return new Promise((resolve) => {
        const check = setInterval(() => {
          if (this.session) {
            clearInterval(check);
            resolve(this.session);
          }
        }, 100);
      });
    }
    
    this.isLoading = true;
    
    try {
      // 使用 WASM 后端（兼容性最好）
      // 也可切换 WebGL 或 WebGPU 后端
      this.session = await ort.InferenceSession.create('/models/modnet.onnx', {
        executionProviders: [
          { name: 'wasm' },
          // { name: 'webgl' },  // 性能更好
          // { name: 'webgpu' }, // 未来方案
        ],
        graphOptimizationLevel: 'all',
      });
      
      return this.session;
    } finally {
      this.isLoading = false;
    }
  }
}

export const aiService = new AIService();
```

**Step 2: 图像预处理**
```typescript
// services/aiService.ts (续)
private preprocess(image: HTMLImageElement): Float32Array {
  const size = 512; // MODNet 输入尺寸
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  
  // 保持比例缩放 + 居中裁剪
  const scale = Math.max(size / image.width, size / image.height);
  const x = (size - image.width * scale) / 2;
  const y = (size - image.height * scale) / 2;
  
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(image, x, y, image.width * scale, image.height * scale);
  
  const imageData = ctx.getImageData(0, 0, size, size);
  
  // 归一化到 [0, 1] 并转为 CHW 格式
  const input = new Float32Array(3 * size * size);
  for (let i = 0; i < size * size; i++) {
    input[i] = imageData.data[i * 4] / 255;           // R
    input[size * size + i] = imageData.data[i * 4 + 1] / 255; // G
    input[2 * size * size + i] = imageData.data[i * 4 + 2] / 255; // B
  }
  
  return input;
}
```

**Step 3: 推理执行**
```typescript
// services/aiService.ts (续)
async removeBackground(image: HTMLImageElement): Promise<Blob> {
  const session = await this.loadModel();
  
  const inputTensor = new ort.Tensor(
    'float32',
    this.preprocess(image),
    [1, 3, 512, 512] // [batch, channels, height, width]
  );
  
  const feeds = { input: inputTensor };
  const results = await session.run(feeds);
  const matte = results.output.data as Float32Array;
  
  // 后处理：生成带透明度的 PNG
  const size = 512;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  
  const originalData = ctx.getImageData(0, 0, image.width, image.height);
  
  // 将 matte 映射回原图尺寸
  for (let i = 0; i < originalData.data.length; i += 4) {
    const matteIndex = Math.floor(i / 4) * (512 * 512) / (image.width * image.height);
    const alpha = Math.round(matte[matteIndex] * 255);
    originalData.data[i + 3] = alpha;
  }
  
  ctx.putImageData(originalData, 0, 0);
  
  return await canvas.convertToBlob({ type: 'image/png' });
}
```

**Step 4: Web Worker 封装**
```typescript
// workers/ai-inference.worker.ts
import { aiService } from '../services/aiService';

self.onmessage = async (
  e: MessageEvent<{ image: ImageBitmap; type: 'removeBackground' }>
) => {
  const { image, type } = e.data;
  
  try {
    if (type === 'removeBackground') {
      const blob = await aiService.removeBackground(image);
      
      self.postMessage(
        { type: 'SUCCESS', blob },
        [blob] // transferable
      );
    }
  } catch (error) {
    self.postMessage({ type: 'ERROR', error: (error as Error).message });
  }
};
```

**Step 5: React Hook**
```typescript
// hooks/useBackgroundRemoval.ts
export const useBackgroundRemoval = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const workerRef = useRef<Worker | null>(null);
  
  useEffect(() => {
    workerRef.current = new Worker(
      new URL('../workers/ai-inference.worker.ts', import.meta.url),
      { type: 'module' }
    );
    
    workerRef.current.onmessage = (e: MessageEvent) => {
      if (e.data.type === 'SUCCESS') {
        setIsProcessing(false);
        setProgress(100);
        // 返回处理后的 blob
        return e.data.blob;
      } else if (e.data.type === 'ERROR') {
        setIsProcessing(false);
        throw new Error(e.data.error);
      }
    };
    
    return () => workerRef.current?.terminate();
  }, []);
  
  const removeBackground = useCallback(async (image: HTMLImageElement) => {
    setIsProcessing(true);
    setProgress(0);
    
    const bitmap = await createImageBitmap(image);
    workerRef.current?.postMessage(
      { image: bitmap, type: 'removeBackground' },
      [bitmap]
    );
  }, []);
  
  return { removeBackground, isProcessing, progress };
};
```

---

### 3.4 去水印模块

#### 技术路径

**MVP 方案：Canvas 邻域填充（Inpainting）**
```typescript
// services/watermarkRemover.ts
class WatermarkRemover {
  // 基础修复：基于邻域像素的均值填充
  static inpaint(
    imageData: ImageData,
    mask: ImageData,
    radius: number = 5
  ): ImageData {
    const { width, height, data } = imageData;
    const result = new Uint8ClampedArray(data);
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        
        // mask 中非零表示水印区域
        if (mask.data[idx] > 0) {
          let r = 0, g = 0, b = 0, count = 0;
          
          // 采样周围非水印像素
          for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
              
              const nIdx = (ny * width + nx) * 4;
              if (mask.data[nIdx] === 0) { // 非水印区域
                r += data[nIdx];
                g += data[nIdx + 1];
                b += data[nIdx + 2];
                count++;
              }
            }
          }
          
          if (count > 0) {
            result[idx] = r / count;
            result[idx + 1] = g / count;
            result[idx + 2] = b / count;
          }
        }
      }
    }
    
    return new ImageData(result, width, height);
  }
  
  // 进阶：基于 Fast Marching Method 的修复
  static fastMarchingInpaint(
    imageData: ImageData,
    mask: ImageData
  ): ImageData {
    // TODO: 实现 FMM 算法
    // 参考：Telea 算法（2004）
    return this.inpaint(imageData, mask, 3);
  }
}
```

**涂抹工具实现**
```typescript
// components/WatermarkEditor/BrushTool.tsx
const BrushTool = () => {
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(20);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const handleMouseDown = (e: MouseEvent) => {
    setIsDrawing(true);
    drawMask(e);
  };
  
  const handleMouseMove = (e: MouseEvent) => {
    if (!isDrawing) return;
    drawMask(e);
  };
  
  const drawMask = (e: MouseEvent) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    
    ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.arc(e.offsetX, e.offsetY, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  };
  
  return (
    <div className="brush-tool">
      <input
        type="range"
        min="5"
        max="100"
        value={brushSize}
        onChange={(e) => setBrushSize(Number(e.target.value))}
      />
      <canvas ref={canvasRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} />
    </div>
  );
};
```

#### ⚠️ 法律风险说明

| 风险项 | 说明 | 缓解策略 |
|--------|------|----------|
| 版权侵权 | 去除他人水印可能侵犯原作者版权 | 用户协议明确禁止用于侵权目的 |
| 责任归属 | 平台可能承担连带责任 | 免责声明 + 使用日志记录 |
| 滥用风险 | 可能被用于伪造内容 | 添加使用次数限制 + 分辨率限制（≤1080p） |
| 地域法律 | 不同国家/地区法律不同 | 按 IP 地域限制功能可用性 |

#### 使用限制策略
```typescript
// config/watermarkLimits.ts
export const WATERMARK_LIMITS = {
  maxResolution: 1920, // 最大宽度/高度
  maxUsagePerDay: 5,   // 每日使用次数
  requiresAuth: true,  // 必须登录
  logUsage: true,      // 记录使用日志
};
```

---

## 四、安全与防爬机制

### 4.1 资源加密机制

**Step 1: AES-256-GCM 加密**
```typescript
// services/resourceEncryption.ts
class ResourceEncryptor {
  private static async deriveKey(token: string): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(token),
      'HKDF',
      false,
      ['deriveBits', 'deriveKey']
    );
    
    return crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: encoder.encode('avatar-editor-salt'),
        info: encoder.encode('resource-key'),
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }
  
  static async encrypt(data: ArrayBuffer, token: string): Promise<Uint8Array> {
    const key = await this.deriveKey(token);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );
    
    return new Uint8Array([...iv, ...new Uint8Array(encrypted)]);
  }
  
  static async decrypt(encryptedData: Uint8Array, token: string): Promise<ArrayBuffer> {
    const key = await this.deriveKey(token);
    const iv = encryptedData.slice(0, 12);
    const ciphertext = encryptedData.slice(12);
    
    return crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
  }
}
```

**Step 2: 分片加载**
```typescript
// services/chunkedLoader.ts
interface ResourceChunk {
  id: number;
  data: Uint8Array;
  signature: string;
}

class ChunkedLoader {
  static async loadResource(url: string, token: string): Promise<Blob> {
    const chunkCount = await this.getChunkCount(url, token);
    const chunks: ResourceChunk[] = [];
    
    // 并发加载分片
    const promises = Array.from({ length: chunkCount }, async (_, i) => {
      const response = await fetch(`${url}/chunk-${i}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'X-Chunk-ID': i.toString(),
        },
      });
      
      const encrypted = new Uint8Array(await response.arrayBuffer());
      const decrypted = await ResourceEncryptor.decrypt(encrypted, token);
      
      return { id: i, data: new Uint8Array(decrypted) };
    });
    
    const loadedChunks = await Promise.all(promises);
    
    // 验证 + 重组
    const sorted = loadedChunks.sort((a, b) => a.id - b.id);
    const blob = new Blob(sorted.map((c) => c.data));
    
    return blob;
  }
  
  private static async getChunkCount(url: string, token: string): Promise<number> {
    const res = await fetch(`${url}/manifest`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const { chunks } = await res.json();
    return chunks;
  }
}
```

**Step 3: 动态 Token**
```typescript
// services/authToken.ts
class AuthTokenManager {
  private token: string | null = null;
  private expiresAt = 0;
  private refreshPromise: Promise<string> | null = null;
  
  async getToken(): Promise<string> {
    if (this.token && Date.now() < this.expiresAt) {
      return this.token;
    }
    
    if (this.refreshPromise) return this.refreshPromise;
    
    this.refreshPromise = this.refreshToken();
    const newToken = await this.refreshPromise;
    this.refreshPromise = null;
    
    return newToken;
  }
  
  private async refreshToken(): Promise<string> {
    const { supabase } = await import('../lib/supabase');
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) throw new Error('Not authenticated');
    
    const { data } = await supabase.functions.invoke('get-resource-token');
    
    this.token = data.token;
    this.expiresAt = Date.now() + data.expires_in * 1000;
    
    return this.token!;
  }
}

export const authToken = new AuthTokenManager();
```

### 4.2 Canvas 渲染防泄露

```typescript
// utils/canvasSecurity.ts
export class CanvasSecurity {
  // 禁止右键保存
  static preventContextMenu(canvas: HTMLCanvasElement) {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  
  // 使用 toBlob 而非 toDataURL（避免 base64 暴露）
  static async exportSecure(stage: Konva.Stage): Promise<Blob> {
    return new Promise((resolve) => {
      stage.toBlob((blob) => {
        resolve(blob);
      }, { mimeType: 'image/png' });
    });
  }
  
  // 下载时添加隐形水印（可选）
  static addInvisibleWatermark(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // LSB 隐写
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const watermark = 'AVATAR-EDITOR';
    const bits = this.stringToBits(watermark);
    
    for (let i = 0; i < bits.length && i < imageData.data.length; i++) {
      imageData.data[i * 4] = (imageData.data[i * 4] & 0xFE) | bits[i];
    }
    
    ctx.putImageData(imageData, 0, 0);
  }
  
  private static stringToBits(str: string): number[] {
    const bits: number[] = [];
    for (const char of str) {
      const binary = char.charCodeAt(0).toString(2).padStart(8, '0');
      bits.push(...binary.split('').map(Number));
    }
    return bits;
  }
}
```

---

## 五、性能优化策略

### 5.1 优化矩阵

| 优化手段 | 应用场景 | 预期提升 |
|----------|----------|----------|
| **Web Worker** | GIF 解码/编码、AI 推理 | 主线程阻塞消除 |
| **OffscreenCanvas** | 动帧渲染、图像处理 | 渲染性能提升 30-50% |
| **WASM** | gifuct-js 解码、ffmpeg.wasm 编码 | 解码速度提升 2-5x |
| **WebGPU** | AI 模型推理（未来） | GPU 加速，推理时间降低 60% |
| **createImageBitmap** | 图片解码 | 比 new Image() 快 2-3x |
| **分包加载** | AI 模型懒加载 | 首屏体积减少 60% |
| **虚拟滚动** | 帧预览列表 | 渲染性能提升 10x（大量帧时） |

### 5.2 具体实现

**Web Worker 线程池**
```typescript
// utils/workerPool.ts
class WorkerPool {
  private workers: Worker[] = [];
  private queue: Task[] = [];
  
  constructor(workerUrl: URL, size: number = navigator.hardwareConcurrency) {
    for (let i = 0; i < size; i++) {
      this.workers.push(new Worker(workerUrl, { type: 'module' }));
    }
  }
  
  async execute<T>(message: any): Promise<T> {
    if (this.workers.length === 0) {
      return new Promise((resolve) => this.queue.push({ message, resolve }));
    }
    
    const worker = this.workers.pop()!;
    
    return new Promise((resolve) => {
      worker.onmessage = (e: MessageEvent) => {
        this.workers.push(worker);
        resolve(e.data);
        
        // 处理队列
        if (this.queue.length > 0) {
          const next = this.queue.shift()!;
          this.execute(next.message).then(next.resolve);
        }
      };
      worker.postMessage(message);
    });
  }
}

// 使用示例
const gifDecoderPool = new WorkerPool(
  new URL('../workers/gif-decoder.worker.ts', import.meta.url),
  2
);
```

**OffscreenCanvas 渲染**
```typescript
// components/CanvasEditor/OffscreenRenderer.ts
export class OffscreenRenderer {
  private offscreen: OffscreenCanvas;
  private ctx: OffscreenCanvasRenderingContext2D;
  
  constructor(width: number, height: number) {
    this.offscreen = new OffscreenCanvas(width, height);
    this.ctx = this.offscreen.getContext('2d')!;
  }
  
  async render(image: ImageBitmap): Promise<ImageBitmap> {
    this.ctx.clearRect(0, 0, this.offscreen.width, this.offscreen.height);
    this.ctx.drawImage(image, 0, 0);
    
    // 转移回主线程
    return await this.offscreen.transferToImageBitmap();
  }
}
```

**分包加载配置（Vite）**
```typescript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'ai-model': ['onnxruntime-web'],
          'gif-decoder': ['gifuct-js'],
          'gif-encoder': ['gif.js'],
          'ffmpeg': ['@ffmpeg/ffmpeg'],
          'canvas-engine': ['konva', 'react-konva'],
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
});
```

**模型懒加载**
```typescript
// utils/lazyLoader.ts
export const lazyLoadModel = async () => {
  const { aiService } = await import('../services/aiService');
  return aiService.loadModel();
};

// React 中使用
const AIButton = () => {
  const modelRef = useRef<Promise<void> | null>(null);
  
  const handlePreload = () => {
    if (!modelRef.current) {
      modelRef.current = lazyLoadModel();
    }
  };
  
  return <button onMouseEnter={handlePreload}>AI 去背景</button>;
};
```

---

## 六、难点分析与解决方案

### 6.1 动图处理难点

| 难点 | 说明 | 解决方案 |
|------|------|----------|
| **内存占用** | 多帧 GIF 解码后占用大量内存 | 使用 Web Worker + 分帧处理；及时释放不再使用的帧 |
| **性能瓶颈** | 编码 GIF 时主线程卡顿 | 使用 gif.js 的 Worker 模式；OffscreenCanvas 渲染 |
| **帧率一致性** | 原始 GIF 帧率不规则 | 统一帧率（如 100ms/帧），用户可调整 |
| **WebP 兼容性** | 浏览器对 WebP 动画支持不一致 | 使用 ffmpeg.wasm 统一处理；降级到 GIF |
| **透明度处理** | GIF 透明度处理复杂 | 使用 disposeType 正确处理透明区域 |

**内存优化实现**
```typescript
// utils/memoryManager.ts
class MemoryManager {
  private frames: Map<number, ImageData> = new Map();
  private maxCachedFrames = 10;
  
  cacheFrame(index: number, imageData: ImageData): void {
    if (this.frames.size >= this.maxCachedFrames) {
      const firstKey = this.frames.keys().next().value;
      this.frames.delete(firstKey);
    }
    this.frames.set(index, imageData);
  }
  
  getFrame(index: number): ImageData | null {
    return this.frames.get(index) || null;
  }
  
  clear(): void {
    this.frames.clear();
  }
}
```

### 6.2 AI 抠图难点

| 难点 | 说明 | 解决方案 |
|------|------|----------|
| **模型体积** | MODNet 模型约 2.3MB | WASM 分包加载；首次使用才下载 |
| **推理速度** | CPU 推理需 2-5 秒 | 切换 WebGL 后端；Web Worker 执行 |
| **精度问题** | 复杂背景/半透明边缘效果差 | 使用 U²-Net（精度优先）；提供边缘优化选项 |
| **内存限制** | 大图片推理可能 OOM | 限制输入尺寸（最大 2048x2048）；缩放推理 |

**WebGL 后端配置**
```typescript
// services/aiService.ts (WebGL 配置)
const session = await ort.InferenceSession.create('/models/modnet.onnx', {
  executionProviders: [{ name: 'webgl' }],
  webgl: {
    packed: true,          // 使用 packed texture
    async: true,           // 异步执行
    experimental: true,    // 启用实验性优化
  },
});
```

### 6.3 防爬机制难点

| 难点 | 说明 | 解决方案 |
|------|------|----------|
| **资源暴露** | 边框/贴图资源可通过 Network 查看 | AES 加密 + 动态 Token + 分片加载 |
| **Token 泄露** | 静态 Token 可被复用 | Token 短时效（5 分钟）+ 刷新机制 |
| **Canvas 截图** | 用户可截图获取内容 | 添加隐形水印；无法完全阻止，但可溯源 |

---

## 七、MVP 最小实现范围

### 优先级排序

| 优先级 | 模块 | 功能 | 预估工作量 |
|--------|------|------|-----------|
| **P0** | 基础编辑器 | 图片上传、裁剪、旋转、缩放、拖拽 | 核心 |
| **P0** | 圆形头像 | 圆形裁剪、边框 | 核心 |
| **P0** | 认证系统 | Supabase Auth（邮箱+OAuth） | 核心 |
| **P1** | 贴图系统 | 基础贴图添加、移动、缩放 | 重要 |
| **P1** | 实时预览 | Canvas 导出 PNG | 重要 |
| **P1** | 安全机制 | 基础加密 + Token | 重要 |
| **P2** | GIF 处理 | GIF 拆帧、重新编码 | 进阶 |
| **P2** | AI 抠图 | MODNet 推理 | 进阶 |
| **P3** | WebP 动图 | 支持 WebP 动图 | 未来 |
| **P3** | 去水印 | 基础涂抹修复 | 未来 |

---

## 八、项目目录结构

```
avatar-editing/
├── public/
│   ├── models/
│   │   └── modnet.onnx                    # AI 抠图模型
│   ├── gif.worker.js                      # GIF 编码 Worker
│   └── favicon.ico
├── src/
│   ├── assets/
│   │   ├── frames/                        # 边框资源（加密）
│   │   │   ├── frame-1.encrypted
│   │   │   └── ...
│   │   └── stickers/                      # 贴图资源（加密）
│   │       ├── sticker-1.encrypted
│   │       └── ...
│   ├── components/
│   │   ├── AvatarEditor/
│   │   │   ├── index.tsx
│   │   │   ├── CanvasStage.tsx           # Konva Stage 组件
│   │   │   ├── EditableImage.tsx         # 可编辑图片
│   │   │   ├── CircularClip.tsx          # 圆形裁剪
│   │   │   ├── FrameManager.tsx          # 边框管理
│   │   │   ├── StickerManager.tsx        # 贴图管理
│   │   │   └── TransformerWrapper.tsx    # 缩放旋转控制
│   │   ├── GifEditor/
│   │   │   ├── index.tsx
│   │   │   ├── FramePreview.tsx          # 帧预览
│   │   │   ├── Timeline.tsx              # 时间轴
│   │   │   └── ExportDialog.tsx          # 导出对话框
│   │   ├── AiTools/
│   │   │   ├── index.tsx
│   │   │   ├── BackgroundRemoval.tsx     # AI 去背景
│   │   │   └── WatermarkRemover.tsx      # 去水印
│   │   ├── Auth/
│   │   │   ├── index.tsx
│   │   │   ├── LoginForm.tsx
│   │   │   └── OAuthButtons.tsx
│   │   ├── Layout/
│   │   │   ├── AppLayout.tsx             # 主布局
│   │   │   ├── Toolbar.tsx               # 左侧工具栏
│   │   │   ├── PropertiesPanel.tsx       # 右侧属性面板
│   │   │   └── Header.tsx                # 顶部栏
│   │   └── common/
│   │       ├── Button.tsx
│   │       ├── Dialog.tsx
│   │       ├── Dropzone.tsx              # 拖拽上传
│   │       └── Toast.tsx
│   ├── hooks/
│   │   ├── useBackgroundRemoval.ts       # AI 去背景 Hook
│   │   ├── useRealtimePreview.ts         # 实时预览 Hook
│   │   ├── useWatermarkRemover.ts        # 去水印 Hook
│   │   └── useKeyboardShortcuts.ts       # 快捷键 Hook
│   ├── store/
│   │   ├── editorStore.ts               # 编辑器状态（Zustand）
│   │   ├── gifStore.ts                  # GIF 状态
│   │   └── authStore.ts                 # 认证状态
│   ├── services/
│   │   ├── aiService.ts                 # AI 推理服务
│   │   ├── resourceEncryption.ts        # 资源加密
│   │   ├── chunkedLoader.ts             # 分片加载
│   │   ├── authToken.ts                 # Token 管理
│   │   ├── canvasSecurity.ts            # Canvas 安全
│   │   ├── watermarkRemover.ts          # 去水印算法
│   │   └── webpHandler.ts               # WebP 处理
│   ├── workers/
│   │   ├── gif-decoder.worker.ts        # GIF 解码 Worker
│   │   ├── gif-encoder.worker.ts        # GIF 编码 Worker
│   │   └── ai-inference.worker.ts       # AI 推理 Worker
│   ├── utils/
│   │   ├── workerPool.ts                # Worker 线程池
│   │   ├── memoryManager.ts             # 内存管理
│   │   ├── lazyLoader.ts                # 懒加载
│   │   └── imageHelpers.ts              # 图片工具函数
│   ├── lib/
│   │   ├── supabase.ts                  # Supabase 客户端
│   │   └── constants.ts                 # 常量配置
│   ├── config/
│   │   ├── watermarkLimits.ts           # 去水印限制
│   │   └── editorConfig.ts              # 编辑器配置
│   ├── types/
│   │   ├── editor.ts                    # 编辑器类型
│   │   ├── gif.ts                       # GIF 类型
│   │   └── ai.ts                        # AI 类型
│   ├── pages/
│   │   ├── Home.tsx                     # 首页
│   │   ├── Editor.tsx                   # 编辑器页面
│   │   ├── GifEditor.tsx                # GIF 编辑页面
│   │   └── Login.tsx                    # 登录页面
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css                        # 全局样式
│   └── vite-env.d.ts
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
└── postcss.config.js
```

---

## 九、可扩展方向

### 9.1 商业化方向

| 方向 | 实现方式 | 技术难点 |
|------|----------|----------|
| **高级模板** | 付费边框/贴图模板 | 资源加密 + DRM |
| **批量处理** | 批量头像生成 | Worker 队列 + 进度管理 |
| **API 服务** | 后端 API 提供 AI 处理 | 服务器 GPU 部署 |
| **团队协作** | 共享模板/配置 | Supabase 实时订阅 |
| **插件系统** | 第三方插件市场 | 沙箱执行 + 权限控制 |

### 9.2 插件系统设计

```typescript
// types/plugin.ts
interface AvatarPlugin {
  id: string;
  name: string;
  version: string;
  // 插件入口
  init: (editor: EditorAPI) => void;
  // 插件 UI
  render: () => React.ReactNode;
  // 权限声明
  permissions: string[];
}

interface EditorAPI {
  addLayer: (layer: Layer) => void;
  removeLayer: (id: string) => void;
  exportImage: () => Promise<Blob>;
  on: (event: string, callback: Function) => void;
}

// 插件沙箱
class PluginSandbox {
  private allowedAPIs = new Set(['addLayer', 'exportImage', 'on']);
  
  execute(plugin: AvatarPlugin) {
    const sandboxAPI = new Proxy({} as EditorAPI, {
      get: (target, prop) => {
        if (!this.allowedAPIs.has(prop as string)) {
          throw new Error(`Permission denied: ${String(prop)}`);
        }
        return target[prop as keyof EditorAPI];
      },
    });
    
    plugin.init(sandboxAPI);
  }
}
```

### 9.3 未来技术演进

| 技术 | 时间点 | 收益 |
|------|--------|------|
| **WebGPU AI 推理** | 2026 H2 | 推理速度提升 3-5x |
| **CRDT 协同编辑** | 2027 H1 | 实时多人协作 |
| **WASM SIMD** | 已可用 | 图像处理加速 2x |
| **File System Access API** | 已可用 | 直接读写本地文件 |

---

## 十、关键依赖清单

```json
{
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "konva": "^9.3.0",
    "react-konva": "^18.2.10",
    "zustand": "^4.5.0",
    "immer": "^10.0.0",
    "onnxruntime-web": "^1.16.0",
    "gifuct-js": "^2.1.2",
    "gif.js": "^0.2.0",
    "@ffmpeg/ffmpeg": "^0.12.0",
    "@supabase/supabase-js": "^2.39.0",
    "@radix-ui/react-dialog": "^1.0.0",
    "@tanstack/react-query": "^5.0.0",
    "react-dropzone": "^14.2.0"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0",
    "tailwindcss": "^3.4.0",
    "postcss": "^8.4.0",
    "autoprefixer": "^10.4.0",
    "@types/react": "^18.2.0",
    "@types/gif.js": "^0.2.0"
  }
}
```

---

## 十一、开发路线图

| 阶段 | 内容 | 交付物 |
|------|------|--------|
| **Phase 1** | 基础架构 + 认证 | 项目脚手架 + Supabase Auth |
| **Phase 2** | 头像编辑器 MVP | 上传/裁剪/旋转/缩放/边框 |
| **Phase 3** | 安全机制 | 资源加密 + Token + 分片加载 |
| **Phase 4** | 贴图系统 | 贴图添加/移动/缩放 |
| **Phase 5** | GIF 处理 | 拆帧/编辑/重组 |
| **Phase 6** | AI 抠图 | MODNet 集成 + 优化 |
| **Phase 7** | 去水印 | 基础修复 + 限制策略 |
| **Phase 8** | 性能优化 | Worker 池 + OffscreenCanvas |

---

## 十二、总结

本方案以 **浏览器端处理为核心**，强调：

1. **零图片上传** - 所有处理在客户端完成
2. **隐私优先** - 资源加密 + 动态 Token + 分片加载
3. **工程可落地** - 具体技术路径 + 依赖版本 + 目录结构
4. **性能保障** - Web Worker + OffscreenCanvas + WASM + 懒加载
5. **安全合规** - 去水印法律风险 + 使用限制策略

方案已标注各模块 **技术难点** 和 **解决方案**，可直接作为开发依据。