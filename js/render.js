const DEFAULT_WIDTH = 375;
const DEFAULT_HEIGHT = 667;

// 统一创建或获取一个 Canvas 实例，避免小程序子域找不到全局 canvas
let sharedCanvas = null;
if (typeof wx !== 'undefined' && wx.createCanvas) {
  sharedCanvas = wx.createCanvas();
} else if (typeof canvas !== 'undefined') {
  sharedCanvas = canvas;
} else if (typeof globalThis !== 'undefined' && globalThis.canvas) {
  sharedCanvas = globalThis.canvas;
} else if (typeof document !== 'undefined' && document.createElement) {
  sharedCanvas = document.createElement('canvas');
}

if (!sharedCanvas) {
  throw new Error('无法创建 canvas 实例');
}

// 确保全局也能拿到 canvas，兼容旧代码
if (typeof globalThis !== 'undefined') {
  globalThis.canvas = sharedCanvas;
}

let systemInfo = null;
if (typeof wx !== 'undefined' && wx.getSystemInfoSync) {
  systemInfo = wx.getSystemInfoSync();
}

const pixelRatio = systemInfo ? systemInfo.pixelRatio : 1;
const logicalWidth = systemInfo ? systemInfo.windowWidth : DEFAULT_WIDTH;
const logicalHeight = systemInfo ? systemInfo.windowHeight : DEFAULT_HEIGHT;

sharedCanvas.width = logicalWidth * pixelRatio;
sharedCanvas.height = logicalHeight * pixelRatio;
if (sharedCanvas.style) {
  sharedCanvas.style.width = `${logicalWidth}px`;
  sharedCanvas.style.height = `${logicalHeight}px`;
}

const ctx = sharedCanvas.getContext('2d');
ctx.scale(pixelRatio, pixelRatio);

export const stage = {
  width: logicalWidth,
  height: logicalHeight,
  ratio: pixelRatio,
  ctx,
};

export const canvas = sharedCanvas;

export default ctx;
