import SelectionManager from '../src/core/SelectionManager';
import { createSimpleMockCanvas, countColoredPixels } from './testUtils';

function createMockLayerManager() {
  return {
    getActiveLayer() {
      return { id: 1, data: null };
    },
    setLayerData() {},
    getAllLayers() {
      return [{ id: 1 }];
    }
  };
}

function createSelectionManager(canvas, layerManager, selectionType = 'rect') {
  const container = document.createElement('div');
  const selectionManager = new SelectionManager(container, {
    canvas,
    layerManager,
    defaultSelectionType: selectionType,
    onSelectionChange: () => {},
    onAction: () => {},
    onShowToast: () => {}
  });
  selectionManager.setCanvas(canvas);
  selectionManager.setLayerManager(layerManager);
  selectionManager.setSelectionType(selectionType);
  return selectionManager;
}

describe('SelectionManager - 矩形选区', () => {
  let canvas;
  let layerManager;
  let selectionManager;

  beforeEach(() => {
    canvas = createSimpleMockCanvas(16);
    layerManager = createMockLayerManager();
    selectionManager = createSelectionManager(canvas, layerManager, 'rect');
  });

  describe('选区创建', () => {
    test('创建矩形选区', () => {
      selectionManager.handleMouseDown({ x: 2, y: 3 });
      selectionManager.handleMouseMove({ x: 7, y: 8 });
      selectionManager.handleMouseUp({ x: 7, y: 8 });

      expect(selectionManager.hasSelection()).toBe(true);
      const sel = selectionManager.getSelection();
      expect(sel.x).toBe(2);
      expect(sel.y).toBe(3);
      expect(sel.width).toBe(6);
      expect(sel.height).toBe(6);
    });

    test('反向拖拽选区也正确', () => {
      selectionManager.handleMouseDown({ x: 7, y: 8 });
      selectionManager.handleMouseMove({ x: 2, y: 3 });
      selectionManager.handleMouseUp({ x: 2, y: 3 });

      expect(selectionManager.hasSelection()).toBe(true);
      const sel = selectionManager.getSelection();
      expect(sel.x).toBe(2);
      expect(sel.y).toBe(3);
      expect(sel.width).toBe(6);
      expect(sel.height).toBe(6);
    });

    test('单个像素选区', () => {
      selectionManager.handleMouseDown({ x: 5, y: 5 });
      selectionManager.handleMouseUp({ x: 5, y: 5 });

      const sel = selectionManager.getSelection();
      expect(sel.width).toBe(1);
      expect(sel.height).toBe(1);
    });

    test('清除选区', () => {
      selectionManager.handleMouseDown({ x: 2, y: 2 });
      selectionManager.handleMouseMove({ x: 5, y: 5 });
      selectionManager.handleMouseUp({ x: 5, y: 5 });
      expect(selectionManager.hasSelection()).toBeTruthy();

      selectionManager.clearSelection();
      expect(selectionManager.hasSelection()).toBeFalsy();
      expect(selectionManager.getSelection()).toBeNull();
    });
  });

  describe('矩形选区像素判断', () => {
    test('矩形选区包含所有内部像素', () => {
      selectionManager.handleMouseDown({ x: 1, y: 1 });
      selectionManager.handleMouseMove({ x: 3, y: 3 });
      selectionManager.handleMouseUp({ x: 3, y: 3 });

      for (let y = 1; y <= 3; y++) {
        for (let x = 1; x <= 3; x++) {
          expect(selectionManager._isPixelInSelection(x, y)).toBe(true);
        }
      }
    });

    test('矩形选区外部像素不包含', () => {
      selectionManager.handleMouseDown({ x: 2, y: 2 });
      selectionManager.handleMouseMove({ x: 4, y: 4 });
      selectionManager.handleMouseUp({ x: 4, y: 4 });

      expect(selectionManager._isPixelInSelection(1, 3)).toBe(false);
      expect(selectionManager._isPixelInSelection(5, 3)).toBe(false);
      expect(selectionManager._isPixelInSelection(3, 1)).toBe(false);
      expect(selectionManager._isPixelInSelection(3, 5)).toBe(false);
    });
  });

  describe('复制粘贴', () => {
    test('矩形选区复制粘贴位置正确', () => {
      for (let y = 2; y <= 4; y++) {
        for (let x = 2; x <= 4; x++) {
          canvas.setPixel(x, y, '#ff0000');
        }
      }

      selectionManager.handleMouseDown({ x: 2, y: 2 });
      selectionManager.handleMouseMove({ x: 4, y: 4 });
      selectionManager.handleMouseUp({ x: 4, y: 4 });

      selectionManager.copySelection();

      canvas.clear();

      selectionManager.pasteSelection();

      const sel = selectionManager.getSelection();
      expect(sel.x).toBe(2);
      expect(sel.y).toBe(2);
      expect(sel.width).toBe(3);
      expect(sel.height).toBe(3);

      for (let y = 2; y <= 4; y++) {
        for (let x = 2; x <= 4; x++) {
          expect(canvas.getPixel(x, y)).toBe('#ff0000');
        }
      }
    });

    test('复制后粘贴位置可以偏移', () => {
      canvas.setPixel(3, 3, '#00ff00');

      selectionManager.handleMouseDown({ x: 2, y: 2 });
      selectionManager.handleMouseMove({ x: 4, y: 4 });
      selectionManager.handleMouseUp({ x: 4, y: 4 });

      selectionManager.copySelection();
      selectionManager.clearSelection();

      selectionManager.selection = { x: 8, y: 8, width: 3, height: 3 };
      selectionManager.pasteSelection();

      const sel = selectionManager.getSelection();
      expect(sel.x).toBe(8);
      expect(sel.y).toBe(8);
      expect(canvas.getPixel(9, 9)).toBe('#00ff00');
    });
  });

  describe('删除选区', () => {
    test('删除矩形选区内容', () => {
      for (let y = 2; y <= 5; y++) {
        for (let x = 2; x <= 5; x++) {
          canvas.setPixel(x, y, '#ff0000');
        }
      }

      selectionManager.handleMouseDown({ x: 3, y: 3 });
      selectionManager.handleMouseMove({ x: 4, y: 4 });
      selectionManager.handleMouseUp({ x: 4, y: 4 });

      selectionManager.deleteSelection();

      expect(canvas.getPixel(3, 3)).toBeNull();
      expect(canvas.getPixel(4, 4)).toBeNull();
      expect(canvas.getPixel(2, 2)).toBe('#ff0000');
      expect(canvas.getPixel(5, 5)).toBe('#ff0000');
    });
  });

  describe('选区移动（微调）', () => {
    test('方向键移动选区', () => {
      canvas.setPixel(5, 5, '#ff0000');

      selectionManager.handleMouseDown({ x: 4, y: 4 });
      selectionManager.handleMouseMove({ x: 6, y: 6 });
      selectionManager.handleMouseUp({ x: 6, y: 6 });

      selectionManager.nudgeSelection(1, 0);

      expect(canvas.getPixel(6, 5)).toBe('#ff0000');
      expect(canvas.getPixel(4, 5)).toBeNull();
    });

    test('Shift + 方向键移动更多', () => {
      canvas.setPixel(5, 5, '#00ff00');

      selectionManager.handleMouseDown({ x: 4, y: 4 });
      selectionManager.handleMouseMove({ x: 6, y: 6 });
      selectionManager.handleMouseUp({ x: 6, y: 6 });

      selectionManager.nudgeSelection(0, 1, 3);

      const sel = selectionManager.getSelection();
      expect(sel.y).toBe(7);
      expect(canvas.getPixel(5, 8)).toBe('#00ff00');
      expect(canvas.getPixel(5, 5)).toBeNull();
    });

    test('选区移动不会超出画布边界', () => {
      canvas.setPixel(0, 0, '#ff0000');

      selectionManager.handleMouseDown({ x: 0, y: 0 });
      selectionManager.handleMouseMove({ x: 2, y: 2 });
      selectionManager.handleMouseUp({ x: 2, y: 2 });

      selectionManager.nudgeSelection(-1, -1);

      const sel = selectionManager.getSelection();
      expect(sel.x).toBe(0);
      expect(sel.y).toBe(0);
    });
  });
});

describe('SelectionManager - 圆形选区', () => {
  let canvas;
  let layerManager;
  let selectionManager;

  beforeEach(() => {
    canvas = createSimpleMockCanvas(16);
    layerManager = createMockLayerManager();
    selectionManager = createSelectionManager(canvas, layerManager, 'circle');
  });

  describe('圆形选区像素判断', () => {
    test('圆形选区四角像素不被选中', () => {
      const selection = { x: 0, y: 0, width: 5, height: 5 };
      selectionManager.setSelectionType('circle');

      expect(selectionManager._isPixelInSelection(0, 0, selection, 'circle')).toBe(false);
      expect(selectionManager._isPixelInSelection(4, 0, selection, 'circle')).toBe(false);
      expect(selectionManager._isPixelInSelection(0, 4, selection, 'circle')).toBe(false);
      expect(selectionManager._isPixelInSelection(4, 4, selection, 'circle')).toBe(false);

      expect(selectionManager._isPixelInSelection(2, 0, selection, 'circle')).toBe(true);
      expect(selectionManager._isPixelInSelection(2, 4, selection, 'circle')).toBe(true);
      expect(selectionManager._isPixelInSelection(0, 2, selection, 'circle')).toBe(true);
      expect(selectionManager._isPixelInSelection(4, 2, selection, 'circle')).toBe(true);
      expect(selectionManager._isPixelInSelection(2, 2, selection, 'circle')).toBe(true);
    });

    test('圆形选区中心像素被选中', () => {
      const selection = { x: 3, y: 3, width: 7, height: 7 };
      selectionManager.setSelectionType('circle');

      for (let y = 4; y <= 8; y++) {
        for (let x = 4; x <= 8; x++) {
          expect(selectionManager._isPixelInSelection(x, y, selection, 'circle')).toBe(true);
        }
      }
    });

    test('正圆半径为 3 的像素分布', () => {
      const selection = { x: 0, y: 0, width: 7, height: 7 };
      selectionManager.setSelectionType('circle');

      let count = 0;
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          if (selectionManager._isPixelInSelection(x, y, selection, 'circle')) {
            count++;
          }
        }
      }
      expect(count).toBeLessThan(49);
      expect(count).toBeGreaterThan(20);
    });
  });

  describe('圆形选区复制粘贴', () => {
    test('圆形选区只复制圆内像素', () => {
      for (let y = 0; y < 5; y++) {
        for (let x = 0; x < 5; x++) {
          canvas.setPixel(x, y, '#0000ff');
        }
      }

      selectionManager.setSelectionType('circle');
      selectionManager.handleMouseDown({ x: 0, y: 0 });
      selectionManager.handleMouseMove({ x: 4, y: 4 });
      selectionManager.handleMouseUp({ x: 4, y: 4 });

      selectionManager.copySelection();

      canvas.clear();

      selectionManager.selection = { x: 10, y: 10, width: 5, height: 5 };
      selectionManager.pasteSelection();

      const data = canvas.getImageData();
      const count = countColoredPixels(data, '#0000ff');

      expect(count).toBeLessThan(25);
      expect(count).toBeGreaterThan(5);

      expect(canvas.getPixel(10, 10)).toBeNull();
      expect(canvas.getPixel(14, 10)).toBeNull();
      expect(canvas.getPixel(12, 12)).toBe('#0000ff');
    });
  });

  describe('圆形选区删除', () => {
    test('删除圆形选区只删除圆内像素', () => {
      for (let y = 2; y <= 6; y++) {
        for (let x = 2; x <= 6; x++) {
          canvas.setPixel(x, y, '#ff0000');
        }
      }

      selectionManager.setSelectionType('circle');
      selectionManager.handleMouseDown({ x: 2, y: 2 });
      selectionManager.handleMouseMove({ x: 6, y: 6 });
      selectionManager.handleMouseUp({ x: 6, y: 6 });

      selectionManager.deleteSelection();

      expect(canvas.getPixel(2, 2)).toBe('#ff0000');
      expect(canvas.getPixel(6, 2)).toBe('#ff0000');
      expect(canvas.getPixel(2, 6)).toBe('#ff0000');
      expect(canvas.getPixel(6, 6)).toBe('#ff0000');
      expect(canvas.getPixel(4, 4)).toBeNull();
    });
  });
});
