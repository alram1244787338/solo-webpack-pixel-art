import ToolManager from '../src/core/ToolManager';
import { createSimpleMockCanvas, countColoredPixels } from './testUtils';

function createMockPalette(color = '#ff0000') {
  return {
    _color: color,
    getColor() { return this._color; },
    setColor(c) { this._color = c; }
  };
}

function createToolManager(canvas, palette, defaultTool = 'brush') {
  const container = document.createElement('div');
  const toolManager = new ToolManager(container, {
    defaultTool,
    onAction: () => {},
    onPickColor: () => {}
  });
  toolManager.setCanvas(canvas);
  toolManager.setPalette(palette);
  return toolManager;
}

describe('ToolManager - 画笔和橡皮', () => {
  let canvas;
  let palette;
  let toolManager;

  beforeEach(() => {
    canvas = createSimpleMockCanvas(16);
    palette = createMockPalette('#ff0000');
    toolManager = createToolManager(canvas, palette, 'brush');
  });

  describe('画笔工具', () => {
    test('单次点击绘制一个像素', () => {
      toolManager.setTool('brush');
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });
      expect(canvas.getPixel(5, 5)).toBe('#ff0000');
    });

    test('画笔大小为 1 时只绘制一个像素', () => {
      toolManager.brushSize = 1;
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      expect(canvas.getPixel(5, 5)).toBe('#ff0000');
      expect(canvas.getPixel(4, 5)).toBeNull();
      expect(canvas.getPixel(6, 5)).toBeNull();
      expect(canvas.getPixel(5, 4)).toBeNull();
      expect(canvas.getPixel(5, 6)).toBeNull();
    });

    test('画笔大小为 2 时绘制 2x2 区域', () => {
      toolManager.brushSize = 2;
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      expect(canvas.getPixel(5, 5)).toBe('#ff0000');
      expect(canvas.getPixel(4, 5)).toBe('#ff0000');
      expect(canvas.getPixel(5, 4)).toBe('#ff0000');
      expect(canvas.getPixel(4, 4)).toBe('#ff0000');
      expect(canvas.getPixel(6, 5)).toBeNull();
    });

    test('画笔大小为 3 时绘制 3x3 区域', () => {
      toolManager.brushSize = 3;
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          expect(canvas.getPixel(5 + dx, 5 + dy)).toBe('#ff0000');
        }
      }
    });

    test('拖动绘制连续线条', () => {
      toolManager.brushSize = 1;
      toolManager.handleMouseDown({ x: 0, y: 5 });
      toolManager.handleMouseMove({ x: 1, y: 5 });
      toolManager.handleMouseMove({ x: 2, y: 5 });
      toolManager.handleMouseMove({ x: 3, y: 5 });
      toolManager.handleMouseUp({ x: 3, y: 5 });

      expect(canvas.getPixel(0, 5)).toBe('#ff0000');
      expect(canvas.getPixel(1, 5)).toBe('#ff0000');
      expect(canvas.getPixel(2, 5)).toBe('#ff0000');
      expect(canvas.getPixel(3, 5)).toBe('#ff0000');
    });

    test('斜线绘制使用 Bresenham 算法', () => {
      toolManager.brushSize = 1;
      toolManager.handleMouseDown({ x: 0, y: 0 });
      toolManager.handleMouseMove({ x: 2, y: 2 });
      toolManager.handleMouseUp({ x: 2, y: 2 });

      expect(canvas.getPixel(0, 0)).toBe('#ff0000');
      expect(canvas.getPixel(1, 1)).toBe('#ff0000');
      expect(canvas.getPixel(2, 2)).toBe('#ff0000');
    });

    test('不同颜色绘制', () => {
      palette.setColor('#00ff00');
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });
      expect(canvas.getPixel(5, 5)).toBe('#00ff00');
    });
  });

  describe('橡皮工具', () => {
    test('橡皮擦除像素', () => {
      canvas.setPixel(5, 5, '#ff0000');
      expect(canvas.getPixel(5, 5)).toBe('#ff0000');

      toolManager.setTool('eraser');
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });
      expect(canvas.getPixel(5, 5)).toBeNull();
    });

    test('橡皮大小为 3 时擦除 3x3 区域', () => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          canvas.setPixel(5 + dx, 5 + dy, '#ff0000');
        }
      }

      toolManager.setTool('eraser');
      toolManager.brushSize = 3;
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          expect(canvas.getPixel(5 + dx, 5 + dy)).toBeNull();
        }
      }
    });

    test('拖动擦除连续区域', () => {
      for (let x = 0; x < 5; x++) {
        canvas.setPixel(x, 5, '#ff0000');
      }

      toolManager.setTool('eraser');
      toolManager.brushSize = 1;
      toolManager.handleMouseDown({ x: 0, y: 5 });
      toolManager.handleMouseMove({ x: 2, y: 5 });
      toolManager.handleMouseUp({ x: 2, y: 5 });

      expect(canvas.getPixel(0, 5)).toBeNull();
      expect(canvas.getPixel(1, 5)).toBeNull();
      expect(canvas.getPixel(2, 5)).toBeNull();
      expect(canvas.getPixel(3, 5)).toBe('#ff0000');
      expect(canvas.getPixel(4, 5)).toBe('#ff0000');
    });
  });

  describe('缩放状态下的画笔', () => {
    test('缩放后画笔位置正确', () => {
      canvas.setZoom(40);
      toolManager.brushSize = 1;
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      expect(canvas.getPixel(5, 5)).toBe('#ff0000');
      expect(canvas.getPixel(4, 5)).toBeNull();
    });

    test('缩放后画笔大小不变（按像素计算）', () => {
      canvas.setZoom(10);
      toolManager.brushSize = 2;
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      const data = canvas.getImageData();
      const count = countColoredPixels(data, '#ff0000');
      expect(count).toBe(4);
    });
  });

  describe('工具切换', () => {
    test('切换工具后当前工具正确', () => {
      expect(toolManager.getTool()).toBe('brush');
      toolManager.setTool('eraser');
      expect(toolManager.getTool()).toBe('eraser');
      toolManager.setTool('fill');
      expect(toolManager.getTool()).toBe('fill');
    });
  });
});

describe('ToolManager - 油漆桶填充', () => {
  let canvas;
  let palette;
  let toolManager;

  beforeEach(() => {
    canvas = createSimpleMockCanvas(16);
    palette = createMockPalette('#ff0000');
    toolManager = createToolManager(canvas, palette, 'fill');
  });

  describe('基础填充', () => {
    test('空画布填充整个区域', () => {
      toolManager.setTool('fill');
      palette.setColor('#0000ff');
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      const data = canvas.getImageData();
      const count = countColoredPixels(data, '#0000ff');
      expect(count).toBe(16 * 16);
    });

    test('填充相同颜色时不改变', () => {
      canvas.setPixel(5, 5, '#ff0000');
      const before = canvas.getPixel(5, 5);

      toolManager.setTool('fill');
      palette.setColor('#ff0000');
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      const after = canvas.getPixel(5, 5);
      expect(before).toBe(after);
    });
  });

  describe('封闭区域填充', () => {
    test('填充正方形边框内部', () => {
      for (let x = 2; x <= 6; x++) {
        canvas.setPixel(x, 2, '#000000');
        canvas.setPixel(x, 6, '#000000');
      }
      for (let y = 2; y <= 6; y++) {
        canvas.setPixel(2, y, '#000000');
        canvas.setPixel(6, y, '#000000');
      }

      toolManager.setTool('fill');
      palette.setColor('#ff0000');
      toolManager.handleMouseDown({ x: 4, y: 4 });
      toolManager.handleMouseUp({ x: 4, y: 4 });

      for (let y = 3; y <= 5; y++) {
        for (let x = 3; x <= 5; x++) {
          expect(canvas.getPixel(x, y)).toBe('#ff0000');
        }
      }

      expect(canvas.getPixel(1, 4)).toBeNull();
      expect(canvas.getPixel(7, 4)).toBeNull();
      expect(canvas.getPixel(4, 1)).toBeNull();
      expect(canvas.getPixel(4, 7)).toBeNull();
    });

    test('不会超出边界颜色', () => {
      for (let y = 0; y < 16; y++) {
        canvas.setPixel(7, y, '#000000');
      }

      toolManager.setTool('fill');
      palette.setColor('#ff0000');
      toolManager.handleMouseDown({ x: 3, y: 8 });
      toolManager.handleMouseUp({ x: 3, y: 8 });

      for (let y = 0; y < 16; y++) {
        expect(canvas.getPixel(7, y)).toBe('#000000');
      }
      expect(canvas.getPixel(6, 8)).toBe('#ff0000');
      expect(canvas.getPixel(8, 8)).toBeNull();
    });
  });

  describe('对角像素不会错误填充', () => {
    test('4 连通填充，对角线像素不被填充', () => {
      canvas.setPixel(4, 4, '#000000');
      canvas.setPixel(5, 5, '#000000');
      canvas.setPixel(6, 6, '#000000');

      toolManager.setTool('fill');
      palette.setColor('#ff0000');
      toolManager.handleMouseDown({ x: 4, y: 4 });
      toolManager.handleMouseUp({ x: 4, y: 4 });

      expect(canvas.getPixel(4, 4)).toBe('#ff0000');
      expect(canvas.getPixel(5, 5)).toBe('#000000');
      expect(canvas.getPixel(6, 6)).toBe('#000000');
    });

    test('对角相邻的同色像素不会通过对角线传播', () => {
      canvas.setPixel(3, 5, '#00ff00');
      canvas.setPixel(4, 4, '#00ff00');
      canvas.setPixel(5, 5, '#00ff00');
      canvas.setPixel(4, 6, '#00ff00');

      toolManager.setTool('fill');
      palette.setColor('#ff0000');
      toolManager.handleMouseDown({ x: 4, y: 5 });
      toolManager.handleMouseUp({ x: 4, y: 5 });

      expect(canvas.getPixel(4, 5)).toBe('#ff0000');
      expect(canvas.getPixel(3, 5)).toBe('#00ff00');
      expect(canvas.getPixel(5, 5)).toBe('#00ff00');
      expect(canvas.getPixel(4, 4)).toBe('#00ff00');
      expect(canvas.getPixel(4, 6)).toBe('#00ff00');
    });
  });

  describe('边界情况', () => {
    test('画布边缘填充', () => {
      toolManager.setTool('fill');
      palette.setColor('#00ff00');
      toolManager.handleMouseDown({ x: 0, y: 0 });
      toolManager.handleMouseUp({ x: 0, y: 0 });

      const data = canvas.getImageData();
      const count = countColoredPixels(data, '#00ff00');
      expect(count).toBe(16 * 16);
    });

    test('单个像素被同色像素包围', () => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx !== 0 || dy !== 0) {
            canvas.setPixel(5 + dx, 5 + dy, '#0000ff');
          }
        }
      }
      canvas.setPixel(5, 5, '#ff0000');

      toolManager.setTool('fill');
      palette.setColor('#00ff00');
      toolManager.handleMouseDown({ x: 5, y: 5 });
      toolManager.handleMouseUp({ x: 5, y: 5 });

      expect(canvas.getPixel(5, 5)).toBe('#00ff00');
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx !== 0 || dy !== 0) {
            expect(canvas.getPixel(5 + dx, 5 + dy)).toBe('#0000ff');
          }
        }
      }
    });
  });
});
