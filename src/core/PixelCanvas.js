class PixelCanvas {
  constructor(container, options = {}) {
    this.container = container;
    this.gridSize = options.gridSize || 16;
    this.minGridSize = 8;
    this.maxGridSize = 64;
    this.zoom = options.zoom || 20;
    this.minZoom = 4;
    this.maxZoom = 80;
    this.showGrid = options.showGrid !== false;
    this.currentColor = options.currentColor || '#000000';
    this.isDrawing = false;
    this.onPixelChange = options.onPixelChange || (() => {});
    this.onCanvasReady = options.onCanvasReady || (() => {});

    this._init();
  }

  _init() {
    this.container.innerHTML = '';

    this.canvasContainer = document.createElement('div');
    this.canvasContainer.className = 'canvas-container';

    this.backgroundCanvas = document.createElement('canvas');
    this.backgroundCanvas.className = 'canvas-layer';

    this.gridCanvas = document.createElement('canvas');
    this.gridCanvas.className = 'canvas-layer';

    this.mainCanvas = document.createElement('canvas');
    this.mainCanvas.className = 'canvas-layer';

    this.selectionOverlay = document.createElement('div');
    this.selectionOverlay.className = 'selection-overlay';

    this.canvasContainer.appendChild(this.backgroundCanvas);
    this.canvasContainer.appendChild(this.gridCanvas);
    this.canvasContainer.appendChild(this.mainCanvas);
    this.canvasContainer.appendChild(this.selectionOverlay);
    this.container.appendChild(this.canvasContainer);

    this._resizeCanvases();
    this._drawCheckerboard();
    this._drawGrid();
    this._bindEvents();
    this.clear();

    this.onCanvasReady(this);
  }

  _resizeCanvases() {
    const pixelSize = this.gridSize * this.zoom;

    [this.backgroundCanvas, this.gridCanvas, this.mainCanvas].forEach(canvas => {
      canvas.width = pixelSize;
      canvas.height = pixelSize;
      canvas.style.width = pixelSize + 'px';
      canvas.style.height = pixelSize + 'px';
    });

    this.mainCtx = this.mainCanvas.getContext('2d');
    this.mainCtx.imageSmoothingEnabled = false;
  }

  _drawCheckerboard() {
    const ctx = this.backgroundCanvas.getContext('2d');
    const size = this.zoom;
    const total = this.gridSize * this.zoom;

    ctx.clearRect(0, 0, total, total);

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const isLight = (x + y) % 2 === 0;
        ctx.fillStyle = isLight ? '#ffffff' : '#f0f0f0';
        ctx.fillRect(x * size, y * size, size, size);
      }
    }
  }

  _drawGrid() {
    const ctx = this.gridCanvas.getContext('2d');
    const total = this.gridSize * this.zoom;

    ctx.clearRect(0, 0, total, total);

    if (!this.showGrid) return;

    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = this.zoom > 10 ? 1 : 0.5;

    for (let i = 0; i <= this.gridSize; i++) {
      const pos = i * this.zoom;

      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, total);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(total, pos);
      ctx.stroke();
    }
  }

  _bindEvents() {
    const getPixelCoord = (e) => {
      const rect = this.mainCanvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) / this.zoom);
      const y = Math.floor((e.clientY - rect.top) / this.zoom);
      return { x, y };
    };

    this.mainCanvas.addEventListener('mousedown', (e) => {
      const coord = getPixelCoord(e);
      if (this._isValidCoord(coord.x, coord.y)) {
        this.isDrawing = true;
        this._emitEvent('mousedown', coord, e);
      }
    });

    this.mainCanvas.addEventListener('mousemove', (e) => {
      const coord = getPixelCoord(e);
      this._emitEvent('mousemove', coord, e);

      if (this.isDrawing && this._isValidCoord(coord.x, coord.y)) {
        this._emitEvent('drawing', coord, e);
      }
    });

    this.mainCanvas.addEventListener('mouseup', (e) => {
      const coord = getPixelCoord(e);
      this.isDrawing = false;
      this._emitEvent('mouseup', coord, e);
    });

    this.mainCanvas.addEventListener('mouseleave', (e) => {
      if (this.isDrawing) {
        this.isDrawing = false;
        this._emitEvent('mouseup', { x: -1, y: -1 }, e);
      }
    });

    this.mainCanvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -1 : 1;
      this.adjustZoom(delta * 2);
    }, { passive: false });
  }

  _eventHandlers = {};

  on(event, handler) {
    if (!this._eventHandlers[event]) {
      this._eventHandlers[event] = [];
    }
    this._eventHandlers[event].push(handler);
  }

  _emitEvent(event, coord, originalEvent) {
    if (this._eventHandlers[event]) {
      this._eventHandlers[event].forEach(handler => handler(coord, originalEvent));
    }
  }

  _isValidCoord(x, y) {
    return x >= 0 && x < this.gridSize && y >= 0 && y < this.gridSize;
  }

  setPixel(x, y, color) {
    if (!this._isValidCoord(x, y)) return;

    if (color === null || color === 'transparent' || color === '') {
      this.mainCtx.clearRect(x * this.zoom, y * this.zoom, this.zoom, this.zoom);
    } else {
      this.mainCtx.fillStyle = color;
      this.mainCtx.fillRect(x * this.zoom, y * this.zoom, this.zoom, this.zoom);
    }

    this.onPixelChange(x, y, color);
  }

  getPixel(x, y) {
    if (!this._isValidCoord(x, y)) return null;

    const imageData = this.mainCtx.getImageData(
      x * this.zoom + this.zoom / 2,
      y * this.zoom + this.zoom / 2,
      1, 1
    ).data;

    if (imageData[3] === 0) return null;

    const toHex = (n) => n.toString(16).padStart(2, '0');
    return `#${toHex(imageData[0])}${toHex(imageData[1])}${toHex(imageData[2])}`;
  }

  setGridSize(newSize) {
    newSize = Math.max(this.minGridSize, Math.min(this.maxGridSize, newSize));
    if (newSize === this.gridSize) return;

    const oldData = this.getImageData();
    const oldSize = this.gridSize;
    this.gridSize = newSize;

    this._resizeCanvases();
    this._drawCheckerboard();
    this._drawGrid();
    this.clear();

    if (oldData) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = oldSize;
      tempCanvas.height = oldSize;
      const tempCtx = tempCanvas.getContext('2d');
      tempCtx.putImageData(oldData, 0, 0);

      this.mainCtx.imageSmoothingEnabled = false;
      this.mainCtx.drawImage(tempCanvas, 0, 0, oldSize, oldSize, 0, 0, newSize * this.zoom, newSize * this.zoom);
    }

    this._emitEvent('resize', { oldSize, newSize });
  }

  adjustZoom(delta) {
    const newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom + delta));
    this.setZoom(newZoom);
  }

  setZoom(newZoom) {
    newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, newZoom));
    if (newZoom === this.zoom) return;

    const oldData = this.getImageData();
    this.zoom = newZoom;

    this._resizeCanvases();
    this._drawCheckerboard();
    this._drawGrid();

    if (oldData) {
      this.mainCtx.putImageData(oldData, 0, 0);
    }

    this._emitEvent('zoom', { zoom: this.zoom });
  }

  clear() {
    this.mainCtx.clearRect(0, 0, this.mainCanvas.width, this.mainCanvas.height);
  }

  getImageData() {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = this.gridSize;
    exportCanvas.height = this.gridSize;
    const exportCtx = exportCanvas.getContext('2d');
    exportCtx.imageSmoothingEnabled = false;
    exportCtx.drawImage(this.mainCanvas, 0, 0, this.gridSize, this.gridSize);
    return exportCtx.getImageData(0, 0, this.gridSize, this.gridSize);
  }

  putImageData(imageData) {
    this.clear();
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = this.gridSize;
    tempCanvas.height = this.gridSize;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.putImageData(imageData, 0, 0);

    this.mainCtx.imageSmoothingEnabled = false;
    this.mainCtx.drawImage(
      tempCanvas,
      0, 0, this.gridSize, this.gridSize,
      0, 0, this.gridSize * this.zoom, this.gridSize * this.zoom
    );
  }

  showSelection(x, y, width, height) {
    if (x === null || x === undefined) {
      this.hideSelection();
      return;
    }

    this.selectionOverlay.style.display = 'block';
    this.selectionOverlay.style.left = (x * this.zoom) + 'px';
    this.selectionOverlay.style.top = (y * this.zoom) + 'px';
    this.selectionOverlay.style.width = (width * this.zoom) + 'px';
    this.selectionOverlay.style.height = (height * this.zoom) + 'px';
  }

  hideSelection() {
    this.selectionOverlay.style.display = 'none';
  }

  setShowGrid(show) {
    this.showGrid = show;
    this._drawGrid();
  }

  getCanvasSize() {
    return this.gridSize;
  }

  getZoom() {
    return this.zoom;
  }

  getMainCanvas() {
    return this.mainCanvas;
  }
}

export default PixelCanvas;
