import LayerManager from '../src/core/LayerManager';
import { createTestContainer, cleanupTestContainer, getPixelFromImageData } from './testUtils';

describe('LayerManager', () => {
  let container;
  let layerManager;

  beforeEach(() => {
    container = createTestContainer();
    global.alert = jest.fn();
    global.confirm = jest.fn();
  });

  afterEach(() => {
    cleanupTestContainer();
    jest.restoreAllMocks();
  });

  describe('初始化', () => {
    test('默认创建 3 个图层', () => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });

      const layers = layerManager.getAllLayers();
      expect(layers.length).toBe(3);
    });

    test('默认活动图层是第二个（图层 1）', () => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });

      const activeLayer = layerManager.getActiveLayer();
      expect(activeLayer).not.toBeNull();
      expect(activeLayer.name).toBe('图层 1');
    });

    test('背景图层不透明', () => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });

      const layers = layerManager.getAllLayers();
      const bgLayer = layers.find(l => l.name === '背景');
      expect(bgLayer).toBeDefined();

      const data = bgLayer.data.data;
      expect(data[3]).toBe(255);
      expect(data[7]).toBe(255);
    });
  });

  describe('图层操作', () => {
    beforeEach(() => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });
    });

    test('添加新图层', () => {
      const initialCount = layerManager.getAllLayers().length;
      const newLayer = layerManager.addLayer('测试图层');

      expect(newLayer).toBeDefined();
      expect(newLayer.name).toBe('测试图层');
      expect(layerManager.getAllLayers().length).toBe(initialCount + 1);
    });

    test('添加的新图层默认为透明', () => {
      const newLayer = layerManager.addLayer('新图层');
      const data = newLayer.data.data;

      let allTransparent = true;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 0) {
          allTransparent = false;
          break;
        }
      }
      expect(allTransparent).toBe(true);
    });

    test('复制活动图层', () => {
      const activeLayer = layerManager.getActiveLayer();
      const initialCount = layerManager.getAllLayers().length;

      layerManager.duplicateActiveLayer();
      const newLayer = layerManager.getActiveLayer();

      expect(layerManager.getAllLayers().length).toBe(initialCount + 1);
      expect(newLayer.name).toBe(activeLayer.name + ' 副本');
    });

    test('复制后图层数据相同', () => {
      const activeLayer = layerManager.getActiveLayer();
      const testData = new ImageData(16, 16);
      testData.data[0] = 255;
      testData.data[1] = 0;
      testData.data[2] = 255;
      testData.data[3] = 255;
      layerManager.setLayerData(activeLayer.id, testData);

      layerManager.duplicateActiveLayer();
      const newLayer = layerManager.getActiveLayer();

      expect(newLayer.data.data[0]).toBe(255);
      expect(newLayer.data.data[1]).toBe(0);
      expect(newLayer.data.data[2]).toBe(255);
      expect(newLayer.data.data[3]).toBe(255);
    });

    test('删除活动图层', () => {
      global.confirm.mockReturnValue(true);
      const initialCount = layerManager.getAllLayers().length;

      layerManager.deleteActiveLayer();
      expect(layerManager.getAllLayers().length).toBe(initialCount - 1);
    });

    test('删除图层需要确认', () => {
      global.confirm.mockReturnValue(false);
      const initialCount = layerManager.getAllLayers().length;

      layerManager.deleteActiveLayer();
      expect(layerManager.getAllLayers().length).toBe(initialCount);
    });

    test('至少保留一个图层', () => {
      global.confirm.mockReturnValue(true);

      while (layerManager.getAllLayers().length > 1) {
        layerManager.deleteActiveLayer();
      }

      const beforeCount = layerManager.getAllLayers().length;
      layerManager.deleteActiveLayer();
      expect(layerManager.getAllLayers().length).toBe(beforeCount);
      expect(global.alert).toHaveBeenCalled();
    });
  });

  describe('活动图层切换', () => {
    beforeEach(() => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });
    });

    test('setActiveLayer 切换活动图层', () => {
      const layers = layerManager.getAllLayers();
      const firstId = layers[0].id;
      const lastId = layers[layers.length - 1].id;

      expect(layerManager.getActiveLayer().id).not.toBe(lastId);
      layerManager.setActiveLayer(lastId);
      expect(layerManager.getActiveLayer().id).toBe(lastId);
    });

    test('切换图层触发 onActiveLayerChange 回调', () => {
      const callback = jest.fn();
      const lm = new LayerManager(container, {
        gridSize: 16,
        onActiveLayerChange: callback
      });

      const layers = lm.getAllLayers();
      lm.setActiveLayer(layers[0].id);

      expect(callback).toHaveBeenCalled();
    });
  });

  describe('图层数据隔离', () => {
    beforeEach(() => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });
    });

    test('修改活动图层数据不影响其他图层', () => {
      const layers = layerManager.getAllLayers();
      const layer1 = layers[0];
      const layer2 = layers[1];

      layerManager.setActiveLayer(layer1.id);

      const testData = new ImageData(16, 16);
      testData.data[0] = 255;
      testData.data[3] = 255;
      layerManager.setLayerData(layer1.id, testData);

      expect(getPixelFromImageData(layer1.data, 0, 0)).toBe('#ff0000');
      expect(getPixelFromImageData(layer2.data, 0, 0)).toBeNull();
    });

    test('切换图层后操作的是正确的图层', () => {
      const layers = layerManager.getAllLayers();
      const layerA = layers[0];
      const layerB = layers[1];

      const dataA = new ImageData(16, 16);
      dataA.data[0] = 255;
      dataA.data[1] = 0;
      dataA.data[2] = 0;
      dataA.data[3] = 255;
      layerManager.setLayerData(layerA.id, dataA);

      const dataB = new ImageData(16, 16);
      dataB.data[0] = 0;
      dataB.data[1] = 255;
      dataB.data[2] = 0;
      dataB.data[3] = 255;
      layerManager.setLayerData(layerB.id, dataB);

      layerManager.setActiveLayer(layerA.id);
      expect(getPixelFromImageData(layerManager.getActiveLayer().data, 0, 0)).toBe('#ff0000');

      layerManager.setActiveLayer(layerB.id);
      expect(getPixelFromImageData(layerManager.getActiveLayer().data, 0, 0)).toBe('#00ff00');
    });

    test('图层数据是独立拷贝的', () => {
      const layer = layerManager.getActiveLayer();
      const originalData = layer.data.data[0];

      const newData = new ImageData(16, 16);
      newData.data[0] = 128;
      newData.data[3] = 255;
      layerManager.setLayerData(layer.id, newData);

      expect(layer.data.data[0]).toBe(128);
      expect(originalData).not.toBe(128);
    });
  });

  describe('图层显示与隐藏', () => {
    beforeEach(() => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });
    });

    test('切换图层可见性', () => {
      const layer = layerManager.getActiveLayer();
      expect(layer.visible).toBe(true);

      layerManager.toggleVisibility(layer.id);
      expect(layer.visible).toBe(false);

      layerManager.toggleVisibility(layer.id);
      expect(layer.visible).toBe(true);
    });

    test('getVisibleLayers 只返回可见图层', () => {
      const layers = layerManager.getAllLayers();

      layerManager.toggleVisibility(layers[0].id);

      const visibleLayers = layerManager.getVisibleLayers();
      expect(visibleLayers.length).toBe(layers.length - 1);
      expect(visibleLayers.find(l => l.id === layers[0].id)).toBeUndefined();
    });
  });

  describe('图层重命名', () => {
    beforeEach(() => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });
    });

    test('重命名图层', () => {
      const layer = layerManager.getActiveLayer();
      const oldName = layer.name;

      layerManager.renameLayer(layer.id, '新名字');
      expect(layer.name).toBe('新名字');
      expect(layer.name).not.toBe(oldName);
    });

    test('重命名触发 onLayerChange 回调', () => {
      const callback = jest.fn();
      const lm = new LayerManager(container, {
        gridSize: 16,
        onLayerChange: callback
      });

      const layer = lm.getActiveLayer();
      lm.renameLayer(layer.id, '测试重命名');

      expect(callback).toHaveBeenCalledWith('rename', expect.objectContaining({ name: '测试重命名' }));
    });
  });

  describe('图层顺序', () => {
    beforeEach(() => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });
    });

    test('上移图层', () => {
      const layers = layerManager.getAllLayers();
      const bottomLayer = layers[layers.length - 1];
      const bottomIndex = layers.length - 1;

      layerManager.moveLayerUp(bottomLayer.id);

      const newLayers = layerManager.getAllLayers();
      const newIndex = newLayers.findIndex(l => l.id === bottomLayer.id);
      expect(newIndex).toBe(bottomIndex - 1);
    });

    test('下移图层', () => {
      const layers = layerManager.getAllLayers();
      const topLayer = layers[0];
      const topIndex = 0;

      layerManager.moveLayerDown(topLayer.id);

      const newLayers = layerManager.getAllLayers();
      const newIndex = newLayers.findIndex(l => l.id === topLayer.id);
      expect(newIndex).toBe(topIndex + 1);
    });

    test('最顶层图层不能再上移', () => {
      const layers = layerManager.getAllLayers();
      const topLayer = layers[0];

      layerManager.moveLayerUp(topLayer.id);

      const newLayers = layerManager.getAllLayers();
      expect(newLayers[0].id).toBe(topLayer.id);
    });

    test('最底层图层不能再下移', () => {
      const layers = layerManager.getAllLayers();
      const bottomLayer = layers[layers.length - 1];

      layerManager.moveLayerDown(bottomLayer.id);

      const newLayers = layerManager.getAllLayers();
      expect(newLayers[newLayers.length - 1].id).toBe(bottomLayer.id);
    });
  });

  describe('图层透明度', () => {
    beforeEach(() => {
      layerManager = new LayerManager(container, {
        gridSize: 16
      });
    });

    test('设置图层透明度', () => {
      const layer = layerManager.getActiveLayer();
      layerManager.setOpacity(layer.id, 50);
      expect(layer.opacity).toBe(50);
    });

    test('透明度限制在 0-100 之间', () => {
      const layer = layerManager.getActiveLayer();
      layerManager.setOpacity(layer.id, 150);
      expect(layer.opacity).toBe(100);

      layerManager.setOpacity(layer.id, -10);
      expect(layer.opacity).toBe(0);
    });
  });
});
