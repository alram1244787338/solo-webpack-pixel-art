import PixelCanvas from '../src/core/PixelCanvas';
import { createTestContainer, cleanupTestContainer } from './testUtils';

describe('PixelCanvas', () => {
  let container;

  beforeEach(() => {
    container = createTestContainer();
  });

  afterEach(() => {
    cleanupTestContainer();
  });

  describe('初始化', () => {
    test('默认参数创建画布', () => {
      const canvas = new PixelCanvas(container, {
        onCanvasReady: () => {}
      });
      expect(canvas.getCanvasSize()).toBe(16);
      expect(canvas.getZoom()).toBe(20);
    });

    test('自定义尺寸和缩放', () => {
      const canvas = new PixelCanvas(container, {
        gridSize: 32,
        zoom: 10,
        onCanvasReady: () => {}
      });
      expect(canvas.getCanvasSize()).toBe(32);
      expect(canvas.getZoom()).toBe(10);
    });
  });

  describe('像素操作', () => {
    let canvas;

    beforeEach((done) => {
      canvas = new PixelCanvas(container, {
        gridSize: 16,
        zoom: 20,
        onCanvasReady: () => done()
      });
    });

    test('设置和读取单个像素', () => {
      canvas.setPixel(5, 5, '#ff0000');
      const color = canvas.getPixel(5, 5);
      expect(color).toBe('#ff0000');
    });

    test('越界像素返回 null', () => {
      canvas.setPixel(-1, 5, '#ff0000');
      expect(canvas.getPixel(-1, 5)).toBeNull();

      canvas.setPixel(16, 5, '#ff0000');
      expect(canvas.getPixel(16, 5)).toBeNull();

      canvas.setPixel(5, -1, '#ff0000');
      expect(canvas.getPixel(5, -1)).toBeNull();

      canvas.setPixel(5, 16, '#ff0000');
      expect(canvas.getPixel(5, 16)).toBeNull();
    });

    test('透明像素（设为 null）', () => {
      canvas.setPixel(3, 3, '#00ff00');
      expect(canvas.getPixel(3, 3)).toBe('#00ff00');

      canvas.setPixel(3, 3, null);
      expect(canvas.getPixel(3, 3)).toBeNull();
    });

    test('clear 清空画布', () => {
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 5; y++) {
          canvas.setPixel(x, y, '#0000ff');
        }
      }
      expect(canvas.getPixel(2, 2)).toBe('#0000ff');

      canvas.clear();
      expect(canvas.getPixel(2, 2)).toBeNull();
    });
  });

  describe('缩放操作', () => {
    let canvas;

    beforeEach((done) => {
      canvas = new PixelCanvas(container, {
        gridSize: 16,
        zoom: 20,
        onCanvasReady: () => done()
      });
    });

    test('缩放后像素数据保持', () => {
      canvas.setPixel(8, 8, '#ff00ff');
      expect(canvas.getPixel(8, 8)).toBe('#ff00ff');

      canvas.setZoom(40);
      expect(canvas.getZoom()).toBe(40);
      expect(canvas.getPixel(8, 8)).toBe('#ff00ff');
    });

    test('缩放限制在最小最大值之间', () => {
      canvas.setZoom(2);
      expect(canvas.getZoom()).toBe(4);

      canvas.setZoom(100);
      expect(canvas.getZoom()).toBe(80);
    });

    test('adjustZoom 相对调整', () => {
      canvas.setZoom(20);
      canvas.adjustZoom(5);
      expect(canvas.getZoom()).toBe(25);

      canvas.adjustZoom(-10);
      expect(canvas.getZoom()).toBe(15);
    });
  });

  describe('画布尺寸调整', () => {
    let canvas;

    beforeEach((done) => {
      canvas = new PixelCanvas(container, {
        gridSize: 16,
        zoom: 20,
        onCanvasReady: () => done()
      });
    });

    test('修改尺寸后像素被缩放', () => {
      canvas.setPixel(0, 0, '#ff0000');
      canvas.setGridSize(32);
      expect(canvas.getCanvasSize()).toBe(32);
    });

    test('尺寸限制在 8-64 之间', () => {
      canvas.setGridSize(4);
      expect(canvas.getCanvasSize()).toBe(8);

      canvas.setGridSize(100);
      expect(canvas.getCanvasSize()).toBe(64);
    });
  });

  describe('图像数据导入导出', () => {
    let canvas;

    beforeEach((done) => {
      canvas = new PixelCanvas(container, {
        gridSize: 16,
        zoom: 20,
        onCanvasReady: () => done()
      });
    });

    test('getImageData 返回正确尺寸', () => {
      const data = canvas.getImageData();
      expect(data.width).toBe(16);
      expect(data.height).toBe(16);
    });

    test('putImageData 恢复图像', () => {
      canvas.setPixel(5, 5, '#00ffff');
      const data = canvas.getImageData();

      canvas.clear();
      expect(canvas.getPixel(5, 5)).toBeNull();

      canvas.putImageData(data);
      expect(canvas.getPixel(5, 5)).toBe('#00ffff');
    });
  });
});
