class SelectionManager {
  constructor(container, options = {}) {
    this.container = container;
    this.canvas = options.canvas || null;
    this.layerManager = options.layerManager || null;
    this.onSelectionChange = options.onSelectionChange || (() => {});
    this.onAction = options.onAction || (() => {});
    this.onShowToast = options.onShowToast || (() => {});

    this.selection = null;
    this.selectionType = 'rect';
    this.isCreating = false;
    this.isMoving = false;
    this.isDraggingContent = false;
    this.dragStartPos = null;
    this.selectionStartPos = null;
    this.clipboardData = null;
    this.clipboardSize = { width: 0, height: 0 };

    this._initOverlay();
    this._initUI();
  }

  _initOverlay() {
    this.overlay = document.createElement('canvas');
    this.overlay.style.position = 'absolute';
    this.overlay.style.top = '0';
    this.overlay.style.left = '0';
    this.overlay.style.pointerEvents = 'none';
    this.overlay.style.zIndex = '10';
    this.overlay.style.imageRendering = 'pixelated';
  }

  _initUI() {
    this.panel = document.createElement('div');
    this.panel.className = 'section-title';
    this.panel.style.display = 'none';
    this.panel.innerHTML = `
      <span>选区操作</span>
      <div style="display:flex;gap:4px;margin-top:8px;">
        <button class="btn" style="padding:6px 10px;font-size:12px;flex:1;" data-action="copy">📋 复制</button>
        <button class="btn" style="padding:6px 10px;font-size:12px;flex:1;" data-action="cut">✂️ 剪切</button>
      </div>
      <div style="display:flex;gap:4px;margin-top:6px;">
        <button class="btn" style="padding:6px 10px;font-size:12px;flex:1;" data-action="paste">📥 粘贴</button>
        <button class="btn" style="padding:6px 10px;font-size:12px;flex:1;" data-action="delete">🗑️ 删除</button>
      </div>
      <div style="display:flex;gap:4px;margin-top:6px;">
        <button class="btn" style="padding:6px 10px;font-size:12px;flex:1;" data-action="clear">❌ 取消</button>
      </div>
      <div style="margin-top:8px;font-size:11px;color:var(--text-secondary);">
        💡 方向键微调 · Delete 删除 · Ctrl+C/V 复制粘贴
      </div>
    `;

    this.panel.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        this._handleAction(action);
      });
    });

    this.container.appendChild(this.panel);
  }

  setCanvas(canvas) {
    this.canvas = canvas;
    if (canvas && canvas.canvasContainer) {
      if (!this.overlay.parentNode) {
        canvas.canvasContainer.appendChild(this.overlay);
      }
    }
  }

  setLayerManager(layerManager) {
    this.layerManager = layerManager;
  }

  setSelectionType(type) {
    this.selectionType = type;
  }

  startCreation(coord) {
    if (!this.canvas) return;

    this.isCreating = true;
    this.isDraggingContent = false;
    this.selectionStartPos = { ...coord };
    this.selection = {
      x: coord.x,
      y: coord.y,
      width: 1,
      height: 1
    };

    this._updateOverlay();
    this._showPanel();
    this.onSelectionChange(this.selection, this.selectionType);
  }

  updateCreation(coord) {
    if (!this.isCreating || !this.selectionStartPos) return;

    const startX = this.selectionStartPos.x;
    const startY = this.selectionStartPos.y;

    this.selection = {
      x: Math.min(startX, coord.x),
      y: Math.min(startY, coord.y),
      width: Math.abs(coord.x - startX) + 1,
      height: Math.abs(coord.y - startY) + 1
    };

    this._updateOverlay();
    this.onSelectionChange(this.selection, this.selectionType);
  }

  endCreation(coord) {
    if (!this.isCreating) return;

    this.isCreating = false;

    if (this.selection && (this.selection.width < 1 || this.selection.height < 1)) {
      this.clearSelection();
      return;
    }

    this._updateOverlay();
    this.onSelectionChange(this.selection, this.selectionType);
  }

  startDragContent(coord) {
    if (!this.hasSelection()) return;
    if (!this._isCoordInSelection(coord)) return;

    this.isDraggingContent = true;
    this.dragStartPos = { ...coord };
    this._originalSelection = { ...this.selection };
    this._lastRenderedSelection = { ...this.selection };
    this._clipboardBeforeMove = this._copySelectionData();
    this._clearSelectionPixelsAt(this._originalSelection);
    this.onAction('start');
  }

  updateDragContent(coord) {
    if (!this.isDraggingContent || !this._originalSelection) return;

    const dx = coord.x - this.dragStartPos.x;
    const dy = coord.y - this.dragStartPos.y;

    const gridSize = this.canvas.getCanvasSize();
    let newX = this._originalSelection.x + dx;
    let newY = this._originalSelection.y + dy;
    newX = Math.max(0, Math.min(gridSize - this._originalSelection.width, newX));
    newY = Math.max(0, Math.min(gridSize - this._originalSelection.height, newY));

    const newSelection = {
      x: newX,
      y: newY,
      width: this._originalSelection.width,
      height: this._originalSelection.height
    };

    this._clearSelectionPixelsAt(this._lastRenderedSelection);

    this.selection = newSelection;
    this._lastRenderedSelection = { ...newSelection };

    this._updateOverlay();
    this._renderDragContentAt(newSelection);
    this.onSelectionChange(this.selection, this.selectionType);
  }

  endDragContent(coord) {
    if (!this.isDraggingContent) return;

    const dx = coord.x - this.dragStartPos.x;
    const dy = coord.y - this.dragStartPos.y;

    const gridSize = this.canvas.getCanvasSize();
    let finalX = this._originalSelection.x + dx;
    let finalY = this._originalSelection.y + dy;
    finalX = Math.max(0, Math.min(gridSize - this._originalSelection.width, finalX));
    finalY = Math.max(0, Math.min(gridSize - this._originalSelection.height, finalY));

    const finalSelection = {
      x: finalX,
      y: finalY,
      width: this._originalSelection.width,
      height: this._originalSelection.height
    };

    this._clearSelectionPixelsAt(this._lastRenderedSelection);

    this.selection = finalSelection;
    this._renderDragContentAt(finalSelection);

    this.isDraggingContent = false;
    this.dragStartPos = null;
    this._originalSelection = null;
    this._lastRenderedSelection = null;
    this._clipboardBeforeMove = null;

    this._updateOverlay();
    this.onSelectionChange(this.selection, this.selectionType);
    this.onAction('end');
  }

  handleMouseDown(coord) {
    if (!this.canvas) return false;

    if (this.hasSelection() && this._isCoordInSelection(coord)) {
      this.startDragContent(coord);
      return true;
    }

    this.startCreation(coord);
    return true;
  }

  handleMouseMove(coord) {
    if (!this.canvas) return false;

    if (this.isDraggingContent) {
      this.updateDragContent(coord);
      return true;
    }

    if (this.isCreating) {
      this.updateCreation(coord);
      return true;
    }

    return false;
  }

  handleMouseUp(coord) {
    if (!this.canvas) return false;

    if (this.isDraggingContent) {
      this.endDragContent(coord);
      return true;
    }

    if (this.isCreating) {
      this.endCreation(coord);
      return true;
    }

    return false;
  }

  handleKeyDown(e) {
    if (!this.hasSelection()) return false;

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.deleteSelection();
      return true;
    }

    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'c') {
        e.preventDefault();
        this.copySelection();
        return true;
      }
      if (e.key === 'x') {
        e.preventDefault();
        this.cutSelection();
        return true;
      }
      if (e.key === 'v') {
        e.preventDefault();
        this.pasteSelection();
        return true;
      }
    }

    const moveMap = {
      'ArrowUp': { dx: 0, dy: -1 },
      'ArrowDown': { dx: 0, dy: 1 },
      'ArrowLeft': { dx: -1, dy: 0 },
      'ArrowRight': { dx: 1, dy: 0 }
    };

    if (moveMap[e.key]) {
      e.preventDefault();
      const { dx, dy } = moveMap[e.key];
      this.nudgeSelection(dx, dy, e.shiftKey ? 10 : 1);
      return true;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      this.clearSelection();
      return true;
    }

    return false;
  }

  hasSelection() {
    return this.selection && this.selection.width > 0 && this.selection.height > 0;
  }

  getSelection() {
    return this.selection ? { ...this.selection } : null;
  }

  clearSelection() {
    this.selection = null;
    this.isCreating = false;
    this.isDraggingContent = false;
    this._hidePanel();
    this._clearOverlay();
    this.onSelectionChange(null, this.selectionType);
  }

  copySelection() {
    if (!this.hasSelection()) return false;

    const data = this._copySelectionData();
    if (!data) return false;

    this.clipboardData = data;
    this.clipboardSize = {
      width: this.selection.width,
      height: this.selection.height
    };

    this.onShowToast('已复制选区内容', 'success');
    return true;
  }

  cutSelection() {
    if (!this.hasSelection()) return false;

    this.onAction('start');
    this.copySelection();
    this._clearSelectionPixels();
    this.onAction('end');

    this.onShowToast('已剪切选区内容', 'success');
    return true;
  }

  pasteSelection() {
    if (!this.clipboardData || !this.canvas) return false;

    this.onAction('start');

    const activeLayer = this.layerManager ? this.layerManager.getActiveLayer() : null;
    if (!activeLayer) return false;

    const gridSize = this.canvas.getCanvasSize();
    const selX = Math.max(0, Math.min(gridSize - this.clipboardSize.width, this.selection ? this.selection.x : 0));
    const selY = Math.max(0, Math.min(gridSize - this.clipboardSize.height, this.selection ? this.selection.y : 0));

    for (let y = 0; y < this.clipboardSize.height; y++) {
      for (let x = 0; x < this.clipboardSize.width; x++) {
        const srcIdx = (y * this.clipboardSize.width + x) * 4;
        const alpha = this.clipboardData[srcIdx + 3];

        if (alpha > 0) {
          const px = selX + x;
          const py = selY + y;
          const color = `rgb(${this.clipboardData[srcIdx]}, ${this.clipboardData[srcIdx + 1]}, ${this.clipboardData[srcIdx + 2]})`;
          this.canvas.setPixel(px, py, color);
        }
      }
    }

    this.selection = {
      x: selX,
      y: selY,
      width: this.clipboardSize.width,
      height: this.clipboardSize.height
    };

    this._syncActiveLayerFromCanvas();
    this._updateOverlay();
    this._showPanel();
    this.onSelectionChange(this.selection, this.selectionType);
    this.onAction('end');

    this.onShowToast('已粘贴选区内容', 'success');
    return true;
  }

  deleteSelection() {
    if (!this.hasSelection()) return false;

    this.onAction('start');
    this._clearSelectionPixels();
    this.onAction('end');

    this.onShowToast('已删除选区内容', 'success');
    return true;
  }

  nudgeSelection(dx, dy, amount = 1) {
    if (!this.hasSelection()) return;

    this.onAction('start');

    const data = this._copySelectionData();
    this._clearSelectionPixels();

    this.selection.x += dx * amount;
    this.selection.y += dy * amount;

    const gridSize = this.canvas.getCanvasSize();
    this.selection.x = Math.max(0, Math.min(gridSize - this.selection.width, this.selection.x));
    this.selection.y = Math.max(0, Math.min(gridSize - this.selection.height, this.selection.y));

    if (data) {
      for (let y = 0; y < this.selection.height; y++) {
        for (let x = 0; x < this.selection.width; x++) {
          const srcIdx = (y * this.selection.width + x) * 4;
          const alpha = data[srcIdx + 3];
          const canvasX = this.selection.x + x;
          const canvasY = this.selection.y + y;

          if (alpha > 0 && this._isPixelInSelection(canvasX, canvasY)) {
            const color = `rgb(${data[srcIdx]}, ${data[srcIdx + 1]}, ${data[srcIdx + 2]})`;
            this.canvas.setPixel(canvasX, canvasY, color);
          }
        }
      }
    }

    this._syncActiveLayerFromCanvas();
    this._updateOverlay();
    this.onSelectionChange(this.selection, this.selectionType);
    this.onAction('end');
  }

  _isPixelInSelection(px, py, selection = this.selection, type = this.selectionType) {
    if (!selection) return false;

    const { x, y, width, height } = selection;
    const localX = px - x;
    const localY = py - y;

    if (localX < 0 || localX >= width || localY < 0 || localY >= height) {
      return false;
    }

    if (type === 'circle') {
      const centerX = (width - 1) / 2;
      const centerY = (height - 1) / 2;
      const radiusX = width / 2;
      const radiusY = height / 2;

      if (radiusX <= 0 || radiusY <= 0) return false;

      const dx = localX - centerX;
      const dy = localY - centerY;
      const normalized = (dx * dx) / (radiusX * radiusX) + (dy * dy) / (radiusY * radiusY);
      return normalized <= 1.0;
    }

    return true;
  }

  _copySelectionData() {
    if (!this.hasSelection() || !this.canvas) return null;

    const { x, y, width, height } = this.selection;
    const gridSize = this.canvas.getCanvasSize();
    const data = new Uint8ClampedArray(width * height * 4);

    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const canvasX = x + px;
        const canvasY = y + py;
        const destIdx = (py * width + px) * 4;

        if (this._isPixelInSelection(canvasX, canvasY) &&
            canvasX >= 0 && canvasX < gridSize && canvasY >= 0 && canvasY < gridSize) {
          const color = this.canvas.getPixel(canvasX, canvasY);

          if (color) {
            const r = parseInt(color.slice(1, 3), 16);
            const g = parseInt(color.slice(3, 5), 16);
            const b = parseInt(color.slice(5, 7), 16);
            data[destIdx] = r;
            data[destIdx + 1] = g;
            data[destIdx + 2] = b;
            data[destIdx + 3] = 255;
          } else {
            data[destIdx + 3] = 0;
          }
        } else {
          data[destIdx + 3] = 0;
        }
      }
    }

    return data;
  }

  _clearSelectionPixels() {
    this._clearSelectionPixelsAt(this.selection);
  }

  _clearSelectionPixelsAt(selection) {
    if (!selection || !this.canvas) return;

    const { x, y, width, height } = selection;
    const gridSize = this.canvas.getCanvasSize();
    let changed = false;

    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const canvasX = x + px;
        const canvasY = y + py;

        if (this._isPixelInSelection(canvasX, canvasY, selection) &&
            canvasX >= 0 && canvasX < gridSize && canvasY >= 0 && canvasY < gridSize) {
          this.canvas.setPixel(canvasX, canvasY, null);
          changed = true;
        }
      }
    }

    if (changed) {
      this._syncActiveLayerFromCanvas();
    }
  }

  _renderDragContentAt(selection) {
    if (!this._clipboardBeforeMove || !this.canvas || !selection) return;

    const gridSize = this.canvas.getCanvasSize();
    const { width, height, x, y } = selection;

    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const canvasX = x + px;
        const canvasY = y + py;

        if (this._isPixelInSelection(canvasX, canvasY, selection) &&
            canvasX >= 0 && canvasX < gridSize && canvasY >= 0 && canvasY < gridSize) {
          const srcIdx = (py * width + px) * 4;
          const alpha = this._clipboardBeforeMove[srcIdx + 3];

          if (alpha > 0) {
            const color = `rgb(${this._clipboardBeforeMove[srcIdx]}, ${this._clipboardBeforeMove[srcIdx + 1]}, ${this._clipboardBeforeMove[srcIdx + 2]})`;
            this.canvas.setPixel(canvasX, canvasY, color);
          } else {
            this.canvas.setPixel(canvasX, canvasY, null);
          }
        }
      }
    }

    this._syncActiveLayerFromCanvas();
  }

  _renderDragContent(dx, dy) {
    this._renderDragContentAt(this.selection);
  }

  _syncActiveLayerFromCanvas() {
    if (!this.layerManager || !this.canvas) return;

    const activeLayer = this.layerManager.getActiveLayer();
    if (!activeLayer) return;

    const imageData = this.canvas.getImageData();
    this.layerManager.setLayerData(activeLayer.id, imageData);
  }

  _isCoordInSelection(coord) {
    if (!this.hasSelection()) return false;
    return this._isPixelInSelection(coord.x, coord.y);
  }

  _updateOverlay() {
    if (!this.canvas || !this.overlay) return;

    const zoom = this.canvas.getZoom();
    const pixelSize = this.canvas.getCanvasSize() * zoom;

    this.overlay.width = pixelSize;
    this.overlay.height = pixelSize;
    this.overlay.style.width = pixelSize + 'px';
    this.overlay.style.height = pixelSize + 'px';

    const ctx = this.overlay.getContext('2d');
    ctx.clearRect(0, 0, pixelSize, pixelSize);

    if (!this.hasSelection()) return;

    const { x, y, width, height } = this.selection;

    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);

    if (this.selectionType === 'circle') {
      const centerX = (x + width / 2) * zoom;
      const centerY = (y + height / 2) * zoom;
      const radiusX = (width / 2) * zoom;
      const radiusY = (height / 2) * zoom;

      ctx.beginPath();
      ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(
        x * zoom + 1,
        y * zoom + 1,
        width * zoom - 2,
        height * zoom - 2
      );
    }

    ctx.setLineDash([]);

    const handles = [
      { x: x, y: y },
      { x: x + width, y: y },
      { x: x, y: y + height },
      { x: x + width, y: y + height },
      { x: x + width / 2, y: y },
      { x: x + width / 2, y: y + height },
      { x: x, y: y + height / 2 },
      { x: x + width, y: y + height / 2 }
    ];

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 2;

    handles.forEach(h => {
      ctx.beginPath();
      ctx.rect(
        h.x * zoom - 4,
        h.y * zoom - 4,
        8, 8
      );
      ctx.fill();
      ctx.stroke();
    });
  }

  _clearOverlay() {
    if (!this.overlay) return;

    const ctx = this.overlay.getContext('2d');
    ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
  }

  _showPanel() {
    if (this.panel) {
      this.panel.style.display = 'block';
    }
  }

  _hidePanel() {
    if (this.panel) {
      this.panel.style.display = 'none';
    }
  }

  _handleAction(action) {
    switch (action) {
      case 'copy':
        this.copySelection();
        break;
      case 'cut':
        this.cutSelection();
        break;
      case 'paste':
        this.pasteSelection();
        break;
      case 'delete':
        this.deleteSelection();
        break;
      case 'clear':
        this.clearSelection();
        break;
    }
  }
}

export default SelectionManager;
