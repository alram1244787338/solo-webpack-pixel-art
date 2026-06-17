import './styles/styles.scss';
import PixelCanvas from './core/PixelCanvas';
import Palette from './core/Palette';
import ToolManager from './core/ToolManager';
import HistoryManager from './core/HistoryManager';
import LayerManager from './core/LayerManager';
import IOManager from './core/IOManager';
import SelectionManager from './core/SelectionManager';

class PixelArtEditor {
  constructor(container) {
    this.container = container;
    this.currentGridSize = 16;
    this.isInAction = false;
    this.pendingLayerData = null;

    this._init();
  }

  _init() {
    this._buildLayout();
    this._initManagers();
    this._bindCanvasEvents();
    this._bindGlobalEvents();
    this._renderInitialLayer();
    this._saveInitialHistory();
  }

  _buildLayout() {
    this.container.innerHTML = `
      <header class="header">
        <div class="header-title">
          🎨 像素画编辑器
        </div>
        <div class="header-actions">
          <button class="btn" id="btn-clear-canvas">🗑️ 清空画布</button>
          <button class="btn btn-success" id="btn-quick-export">💾 快速导出</button>
        </div>
      </header>

      <div class="main-container">
        <aside class="sidebar">
          <div id="tools-container" class="sidebar-section"></div>
          <div id="canvas-settings" class="sidebar-section canvas-settings">
            <div class="section-title">画布设置</div>
            <div class="setting-item">
              <label>画布尺寸: <span id="grid-size-value" style="color:var(--accent);font-weight:600;">16×16</span></label>
              <input type="range" id="grid-size-slider" min="8" max="64" step="1" value="16" />
              <div class="range-value" id="grid-size-display">16 px</div>
            </div>
            <div class="setting-item">
              <label>
                <input type="checkbox" id="toggle-grid" checked />
                显示网格线
              </label>
            </div>
          </div>
          <div id="palette-container" class="sidebar-section"></div>
        </aside>

        <main class="canvas-wrapper" id="canvas-wrapper">
          <div id="canvas-container"></div>
          <div class="canvas-controls">
            <button id="zoom-out" title="缩小">➖</button>
            <div class="zoom-info" id="zoom-info">100%</div>
            <button id="zoom-in" title="放大">➕</button>
            <button id="zoom-reset" title="重置缩放">🔄</button>
            <button id="zoom-fit" title="适应窗口">⬛</button>
          </div>
        </main>

        <aside class="right-sidebar">
          <div id="history-container" class="sidebar-section"></div>
          <div id="layers-container" class="sidebar-section"></div>
          <div id="io-container" class="sidebar-section"></div>
        </aside>
      </div>

      <footer class="status-bar">
        <div class="status-left">
          <span class="status-item">🖼️ 画布: <span id="status-size">16×16</span></span>
          <span class="status-item">📍 坐标: <span id="status-coord">-</span></span>
          <span class="status-item">🛠️ 工具: <span id="status-tool">画笔</span></span>
        </div>
        <div class="status-right">
          <span class="status-item">📚 图层: <span id="status-layers">3</span></span>
          <span class="status-item">🕐 历史: <span id="status-history">1</span>/50</span>
        </div>
      </footer>

      <div class="toast" id="toast"></div>
    `;
  }

  _initManagers() {
    this.canvas = new PixelCanvas(
      document.getElementById('canvas-container'),
      {
        gridSize: this.currentGridSize,
        zoom: 20,
        currentColor: '#000000',
        onCanvasReady: (canvas) => {
          this._updateZoomInfo(canvas);
        }
      }
    );

    this.palette = new Palette(
      document.getElementById('palette-container'),
      {
        currentColor: '#000000',
        onColorChange: (color) => {
          this._updateStatus();
        }
      }
    );

    this.toolManager = new ToolManager(
      document.getElementById('tools-container'),
      {
        canvas: this.canvas,
        palette: this.palette,
        defaultTool: 'brush',
        onToolChange: (tool) => {
          if (tool !== 'rect-select' && tool !== 'circle-select') {
            if (this.selectionManager) {
              this.selectionManager.clearSelection();
            }
          }
          this._updateStatus();
        },
        onAction: (phase) => {
          if (phase === 'start') {
            this._startAction();
          } else if (phase === 'end') {
            this._endAction();
          }
        },
        onPickColor: () => {}
      }
    );

    this.historyManager = new HistoryManager(
      document.getElementById('history-container'),
      {
        maxHistory: 50,
        onUndo: (state) => this._applyHistoryState(state),
        onRedo: (state) => this._applyHistoryState(state),
        onJump: (state) => this._applyHistoryState(state)
      }
    );

    this.layerManager = new LayerManager(
      document.getElementById('layers-container'),
      {
        gridSize: this.currentGridSize,
        onActiveLayerChange: () => {
          if (this.selectionManager) {
            this.selectionManager.clearSelection();
          }
          this._renderActiveLayerToCanvas();
          this._updateStatus();
        },
        onLayerChange: () => {
          this._updateStatus();
        },
        onLayerDataChange: () => {
          this._renderActiveLayerToCanvas();
        }
      }
    );

    this.ioManager = new IOManager(
      document.getElementById('io-container'),
      {
        canvas: this.canvas,
        layerManager: this.layerManager,
        onImport: (imageData, filename, projectData) => {
          if (projectData) {
            this._loadProject(projectData);
          } else if (imageData) {
            this._applyImportedImage(imageData);
          }
        },
        onExport: () => {},
        onShowToast: (msg, type) => this._showToast(msg, type)
      }
    );

    this.selectionManager = new SelectionManager(
      document.getElementById('tools-container'),
      {
        canvas: this.canvas,
        layerManager: this.layerManager,
        onSelectionChange: () => {
          this._updateStatus();
        },
        onAction: (phase) => {
          if (phase === 'start') {
            this._startAction('选区操作');
          } else if (phase === 'end') {
            this._endAction();
          }
        },
        onShowToast: (msg, type) => this._showToast(msg, type)
      }
    );

    this.selectionManager.setCanvas(this.canvas);
  }

  _bindCanvasEvents() {
    this.canvas.on('mousedown', (coord) => {
      if (!this._isValidCoord(coord)) return;

      const currentTool = this.toolManager.getTool();
      if (currentTool === 'rect-select' || currentTool === 'circle-select') {
        this.selectionManager.setSelectionType(
          currentTool === 'rect-select' ? 'rect' : 'circle'
        );
        this.selectionManager.handleMouseDown(coord);
        return;
      }

      if (this.selectionManager.hasSelection()) {
        this.selectionManager.clearSelection();
      }

      this.toolManager.handleMouseDown(coord);
    });

    this.canvas.on('mousemove', (coord) => {
      this._updateCoord(coord);
      if (!this._isValidCoord(coord)) return;

      const currentTool = this.toolManager.getTool();
      if (currentTool === 'rect-select' || currentTool === 'circle-select') {
        this.selectionManager.handleMouseMove(coord);
        return;
      }

      this.toolManager.handleMouseMove(coord);
    });

    this.canvas.on('mouseup', (coord) => {
      const currentTool = this.toolManager.getTool();
      if (currentTool === 'rect-select' || currentTool === 'circle-select') {
        this.selectionManager.handleMouseUp(coord);
        return;
      }

      this.toolManager.handleMouseUp(coord);
    });

    this.canvas.on('drawing', (coord) => {
      this._syncActiveLayerFromCanvas();
    });

    this.canvas.on('zoom', () => {
      this._updateZoomInfo();
      if (this.selectionManager.hasSelection()) {
        this.selectionManager._updateOverlay();
      }
    });
  }

  _bindGlobalEvents() {
    const gridSlider = document.getElementById('grid-size-slider');
    const gridSizeValue = document.getElementById('grid-size-value');
    const gridSizeDisplay = document.getElementById('grid-size-display');

    gridSlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value);
      gridSizeValue.textContent = `${val}×${val}`;
      gridSizeDisplay.textContent = `${val} px`;
    });

    gridSlider.addEventListener('change', (e) => {
      const newSize = parseInt(e.target.value);
      if (newSize !== this.currentGridSize) {
        this._changeGridSize(newSize);
      }
    });

    document.getElementById('toggle-grid').addEventListener('change', (e) => {
      this.canvas.setShowGrid(e.target.checked);
    });

    document.getElementById('zoom-in').addEventListener('click', () => {
      this.canvas.adjustZoom(4);
    });

    document.getElementById('zoom-out').addEventListener('click', () => {
      this.canvas.adjustZoom(-4);
    });

    document.getElementById('zoom-reset').addEventListener('click', () => {
      this.canvas.setZoom(20);
    });

    document.getElementById('zoom-fit').addEventListener('click', () => {
      this._fitToWindow();
    });

    document.getElementById('btn-clear-canvas').addEventListener('click', () => {
      if (confirm('确定要清空当前图层吗？')) {
        this._startAction('清空画布');
        this.canvas.clear();
        this._syncActiveLayerFromCanvas();
        this._endAction();
      }
    });

    document.getElementById('btn-quick-export').addEventListener('click', () => {
      this.ioManager.exportPNG();
    });

    document.addEventListener('keydown', (e) => {
      const currentTool = this.toolManager.getTool();
      const isSelectionTool = currentTool === 'rect-select' || currentTool === 'circle-select';

      if (isSelectionTool && this.selectionManager.handleKeyDown(e)) {
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey) {
          e.preventDefault();
          this.historyManager.undo();
        } else if ((e.key === 'z' && e.shiftKey) || (e.key === 'y')) {
          e.preventDefault();
          this.historyManager.redo();
        } else if (e.key === 's') {
          e.preventDefault();
          this.ioManager.exportPNG();
        } else if (e.key === 'c' && this.selectionManager.hasSelection()) {
          e.preventDefault();
          this.selectionManager.copySelection();
        } else if (e.key === 'x' && this.selectionManager.hasSelection()) {
          e.preventDefault();
          this.selectionManager.cutSelection();
        } else if (e.key === 'v' && this.selectionManager.clipboardData) {
          e.preventDefault();
          this.selectionManager.pasteSelection();
        }
      } else {
        const toolMap = {
          'b': 'brush',
          'e': 'eraser',
          'g': 'fill',
          'p': 'picker',
          'm': 'rect-select',
          'r': 'rect',
          'o': 'circle',
          'l': 'line'
        };
        if (toolMap[e.key.toLowerCase()]) {
          this.toolManager.setTool(toolMap[e.key.toLowerCase()]);
          if (toolMap[e.key.toLowerCase()] === 'rect-select' ||
              toolMap[e.key.toLowerCase()] === 'circle-select') {
            this.selectionManager.setSelectionType(
              toolMap[e.key.toLowerCase()] === 'rect-select' ? 'rect' : 'circle'
            );
          }
        }

        if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectionManager.hasSelection()) {
          e.preventDefault();
          this.selectionManager.deleteSelection();
        }

        if (e.key === 'Escape') {
          if (this.selectionManager.hasSelection()) {
            this.selectionManager.clearSelection();
          }
        }
      }
    });
  }

  _changeGridSize(newSize) {
    this.currentGridSize = newSize;
    this.layerManager.setGridSize(newSize);
    this.canvas.setGridSize(newSize);
    this._renderActiveLayerToCanvas();
    this._pushHistory('调整画布尺寸');
    this._updateStatus();
  }

  _fitToWindow() {
    const wrapper = document.getElementById('canvas-wrapper');
    const wrapperWidth = wrapper.clientWidth - 80;
    const wrapperHeight = wrapper.clientHeight - 80;
    const maxZoom = Math.floor(Math.min(wrapperWidth, wrapperHeight) / this.currentGridSize);
    const zoom = Math.max(4, Math.min(80, maxZoom));
    this.canvas.setZoom(zoom);
  }

  _updateZoomInfo(canvasInstance = null) {
    const canvas = canvasInstance || this.canvas;
    if (!canvas) return;

    const zoom = canvas.getZoom();
    const percent = Math.round((zoom / 20) * 100);
    const el = document.getElementById('zoom-info');
    if (el) el.textContent = `${percent}%`;
  }

  _isValidCoord(coord) {
    return coord && coord.x >= 0 && coord.y >= 0;
  }

  _updateCoord(coord) {
    const el = document.getElementById('status-coord');
    if (el) {
      el.textContent = this._isValidCoord(coord)
        ? `(${coord.x}, ${coord.y})`
        : '-';
    }
  }

  _updateStatus() {
    document.getElementById('status-size').textContent =
      `${this.currentGridSize}×${this.currentGridSize}`;

    if (this.toolManager) {
      const toolNames = {
        'brush': '画笔', 'eraser': '橡皮', 'fill': '油漆桶',
        'picker': '取色器', 'rect-select': '矩形选区', 'circle-select': '圆形选区',
        'rect': '矩形', 'circle': '圆形', 'line': '直线', 'rect-fill': '填充矩形'
      };
      document.getElementById('status-tool').textContent =
        toolNames[this.toolManager.getTool()] || '-';
    }

    if (this.layerManager) {
      document.getElementById('status-layers').textContent =
        this.layerManager.getAllLayers().length;
    }

    if (this.historyManager) {
      const totalHistory = this.historyManager.undoStack.length;
      document.getElementById('status-history').textContent = totalHistory;
    }

    if (this.selectionManager && this.selectionManager.hasSelection()) {
      const sel = this.selectionManager.getSelection();
      const statusCoord = document.getElementById('status-coord');
      if (statusCoord) {
        statusCoord.textContent = `选区: ${sel.width}×${sel.height}`;
      }
    }
  }

  _renderInitialLayer() {
    this._renderActiveLayerToCanvas();
  }

  _renderActiveLayerToCanvas() {
    if (!this.layerManager) return;
    const activeLayer = this.layerManager.getActiveLayer();
    if (!activeLayer) return;

    this.canvas.putImageData(activeLayer.data);
  }

  _syncActiveLayerFromCanvas() {
    if (!this.layerManager) return;
    const activeLayer = this.layerManager.getActiveLayer();
    if (!activeLayer) return;

    const imageData = this.canvas.getImageData();
    this.layerManager.setLayerData(activeLayer.id, imageData);
  }

  _startAction(label = '编辑') {
    this.isInAction = true;
    const activeLayer = this.layerManager.getActiveLayer();
    if (activeLayer) {
      this.pendingLayerData = new ImageData(
        new Uint8ClampedArray(activeLayer.data.data),
        activeLayer.data.width,
        activeLayer.data.height
      );
    }
    this._pendingLabel = label;
  }

  _endAction() {
    if (!this.isInAction) return;
    this.isInAction = false;

    this._syncActiveLayerFromCanvas();

    const activeLayer = this.layerManager.getActiveLayer();
    if (activeLayer) {
      const newData = new ImageData(
        new Uint8ClampedArray(activeLayer.data.data),
        activeLayer.data.width,
        activeLayer.data.height
      );

      if (!this._imageDataEquals(this.pendingLayerData, newData)) {
        this._pushHistory(this._pendingLabel || '编辑');
      }
    }

    this.pendingLayerData = null;
  }

  _imageDataEquals(a, b) {
    if (!a || !b) return false;
    if (a.width !== b.width || a.height !== b.height) return false;
    for (let i = 0; i < a.data.length; i++) {
      if (a.data[i] !== b.data[i]) return false;
    }
    return true;
  }

  _pushHistory(label = '编辑') {
    const state = {
      layers: this.layerManager.getAllLayers().map(l => ({
        id: l.id,
        name: l.name,
        visible: l.visible,
        opacity: l.opacity,
        data: this._cloneImageData(l.data)
      })),
      activeLayerId: this.layerManager.activeLayerId,
      gridSize: this.currentGridSize
    };
    this.historyManager.pushState(state, label);
    this._updateStatus();
  }

  _saveInitialHistory() {
    this._pushHistory('初始状态');
  }

  _applyHistoryState(state) {
    if (!state) return;

    state.layers.forEach(layerState => {
      const layer = this.layerManager.getLayerById(layerState.id);
      if (layer) {
        layer.name = layerState.name;
        layer.visible = layerState.visible;
        layer.opacity = layerState.opacity;
        layer.data = this._cloneImageData(layerState.data);
      }
    });

    this.layerManager.activeLayerId = state.activeLayerId;
    this.currentGridSize = state.gridSize;

    document.getElementById('grid-size-slider').value = state.gridSize;
    document.getElementById('grid-size-value').textContent = `${state.gridSize}×${state.gridSize}`;
    document.getElementById('grid-size-display').textContent = `${state.gridSize} px`;

    this.canvas.setGridSize(state.gridSize);

    this.layerManager._render();
    this._renderActiveLayerToCanvas();
    this._updateStatus();
  }

  _cloneImageData(imageData) {
    return new ImageData(
      new Uint8ClampedArray(imageData.data),
      imageData.width,
      imageData.height
    );
  }

  _applyImportedImage(imageData) {
    const activeLayer = this.layerManager.getActiveLayer();
    if (!activeLayer) return;

    this._startAction('导入图片');

    this.layerManager.setLayerData(activeLayer.id, imageData);
    this.canvas.putImageData(imageData);

    this._endAction();
  }

  _loadProject(projectData) {
    const newSize = projectData.gridSize;
    this.currentGridSize = newSize;

    document.getElementById('grid-size-slider').value = newSize;
    document.getElementById('grid-size-value').textContent = `${newSize}×${newSize}`;
    document.getElementById('grid-size-display').textContent = `${newSize} px`;

    this.canvas.setGridSize(newSize);

    const layersData = projectData.layers.map(l => ({
      id: l.id,
      name: l.name,
      visible: l.visible,
      opacity: l.opacity,
      data: new ImageData(
        new Uint8ClampedArray(l.data.data),
        l.data.width,
        l.data.height
      )
    }));

    this.layerManager.layers = layersData;
    this.layerManager.activeLayerId = projectData.activeLayerId;
    this.layerManager.layerIdCounter = Math.max(...layersData.map(l => l.id));
    this.layerManager._render();

    this._renderActiveLayerToCanvas();
    this._pushHistory('加载项目');
    this._updateStatus();
  }

  _showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;

    setTimeout(() => {
      toast.className = 'toast';
    }, 2500);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = document.getElementById('app');
  window.pixelEditor = new PixelArtEditor(app);
});

export default PixelArtEditor;
