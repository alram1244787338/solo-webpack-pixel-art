class ToolManager {
  constructor(container, options = {}) {
    this.container = container;
    this.canvas = options.canvas || null;
    this.palette = options.palette || null;
    this.currentTool = options.defaultTool || 'brush';
    this.brushSize = options.brushSize || 1;
    this.onToolChange = options.onToolChange || (() => {});
    this.onAction = options.onAction || (() => {});
    this.onPickColor = options.onPickColor || (() => {});

    this.selectionStart = null;
    this.selectionEnd = null;
    this.lastPixel = null;

    this.TOOLS = [
      { id: 'brush', name: '画笔', icon: '✏️' },
      { id: 'eraser', name: '橡皮', icon: '🧽' },
      { id: 'fill', name: '油漆桶', icon: '🪣' },
      { id: 'picker', name: '取色器', icon: '💧' },
      { id: 'rect-select', name: '矩形选区', icon: '⬜' },
      { id: 'circle-select', name: '圆形选区', icon: '⭕' },
      { id: 'rect', name: '矩形', icon: '⬛' },
      { id: 'circle', name: '圆形', icon: '⚫' },
      { id: 'line', name: '直线', icon: '📏' },
      { id: 'rect-fill', name: '填充矩形', icon: '🟦' }
    ];

    this._init();
  }

  _init() {
    this.container.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = '工具';
    this.container.appendChild(title);

    this.toolsGrid = document.createElement('div');
    this.toolsGrid.className = 'tools-grid';

    this.TOOLS.forEach(tool => {
      const btn = document.createElement('button');
      btn.className = 'tool-btn';
      btn.dataset.tool = tool.id;
      btn.title = tool.name;
      btn.innerHTML = tool.icon;

      if (tool.id === this.currentTool) {
        btn.classList.add('active');
      }

      btn.addEventListener('click', () => this.setTool(tool.id));
      this.toolsGrid.appendChild(btn);
    });

    this.container.appendChild(this.toolsGrid);

    const brushTitle = document.createElement('div');
    brushTitle.className = 'section-title';
    brushTitle.style.marginTop = '16px';
    brushTitle.textContent = '画笔大小';
    this.container.appendChild(brushTitle);

    const brushSizeWrap = document.createElement('div');
    brushSizeWrap.className = 'setting-item';

    this.brushSizeInput = document.createElement('input');
    this.brushSizeInput.type = 'range';
    this.brushSizeInput.min = '1';
    this.brushSizeInput.max = '8';
    this.brushSizeInput.value = this.brushSize;

    this.brushSizeValue = document.createElement('div');
    this.brushSizeValue.className = 'range-value';
    this.brushSizeValue.textContent = `${this.brushSize}px`;

    this.brushSizeInput.addEventListener('input', (e) => {
      this.brushSize = parseInt(e.target.value);
      this.brushSizeValue.textContent = `${this.brushSize}px`;
    });

    brushSizeWrap.appendChild(this.brushSizeInput);
    brushSizeWrap.appendChild(this.brushSizeValue);
    this.container.appendChild(brushSizeWrap);
  }

  setTool(toolId) {
    this.currentTool = toolId;

    this.toolsGrid.querySelectorAll('.tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === toolId);
    });

    this.selectionStart = null;
    this.selectionEnd = null;
    if (this.canvas) {
      this.canvas.hideSelection();
    }

    this.onToolChange(toolId);
  }

  getTool() {
    return this.currentTool;
  }

  setCanvas(canvas) {
    this.canvas = canvas;
  }

  setPalette(palette) {
    this.palette = palette;
  }

  handleMouseDown(coord) {
    if (!this.canvas) return;

    const color = this.palette ? this.palette.getColor() : '#000000';

    switch (this.currentTool) {
      case 'brush':
      case 'eraser':
        this._drawBrush(coord, this.currentTool === 'eraser' ? null : color);
        this.lastPixel = coord;
        this._startAction();
        break;

      case 'fill':
        this._startAction();
        this._floodFill(coord.x, coord.y, color);
        this._endAction();
        break;

      case 'picker':
        this._pickColor(coord);
        break;

      case 'rect':
      case 'circle':
      case 'line':
      case 'rect-fill':
        this.selectionStart = { ...coord };
        this.selectionEnd = { ...coord };
        this._updateSelection();
        this._startAction();
        break;
    }
  }

  handleMouseMove(coord) {
    if (!this.canvas) return;

    const color = this.palette ? this.palette.getColor() : '#000000';

    switch (this.currentTool) {
      case 'brush':
      case 'eraser':
        if (this.lastPixel) {
          this._drawLinePixels(
            this.lastPixel.x, this.lastPixel.y,
            coord.x, coord.y,
            this.currentTool === 'eraser' ? null : color
          );
        }
        this.lastPixel = coord;
        break;

      case 'rect':
      case 'circle':
      case 'line':
      case 'rect-fill':
        if (this.selectionStart) {
          this.selectionEnd = { ...coord };
          this._updateSelection();
        }
        break;
    }
  }

  handleMouseUp(coord) {
    if (!this.canvas) return;

    const color = this.palette ? this.palette.getColor() : '#000000';

    switch (this.currentTool) {
      case 'brush':
      case 'eraser':
        this.lastPixel = null;
        this._endAction();
        break;

      case 'rect':
        if (this.selectionStart && this.selectionEnd) {
          this._drawRectangle(false, color);
          this.canvas.hideSelection();
        }
        this.selectionStart = null;
        this.selectionEnd = null;
        this._endAction();
        break;

      case 'rect-fill':
        if (this.selectionStart && this.selectionEnd) {
          this._drawRectangle(true, color);
          this.canvas.hideSelection();
        }
        this.selectionStart = null;
        this.selectionEnd = null;
        this._endAction();
        break;

      case 'circle':
        if (this.selectionStart && this.selectionEnd) {
          this._drawCircle(false, color);
          this.canvas.hideSelection();
        }
        this.selectionStart = null;
        this.selectionEnd = null;
        this._endAction();
        break;

      case 'line':
        if (this.selectionStart && this.selectionEnd) {
          this._drawLine(
            this.selectionStart.x, this.selectionStart.y,
            this.selectionEnd.x, this.selectionEnd.y,
            color
          );
          this.canvas.hideSelection();
        }
        this.selectionStart = null;
        this.selectionEnd = null;
        this._endAction();
        break;
    }
  }

  _startAction() {
    this.onAction('start');
  }

  _endAction() {
    this.onAction('end');
  }

  _updateSelection() {
    if (!this.selectionStart || !this.selectionEnd || !this.canvas) return;

    const x = Math.min(this.selectionStart.x, this.selectionEnd.x);
    const y = Math.min(this.selectionStart.y, this.selectionEnd.y);
    const width = Math.abs(this.selectionEnd.x - this.selectionStart.x) + 1;
    const height = Math.abs(this.selectionEnd.y - this.selectionStart.y) + 1;

    this.canvas.showSelection(x, y, width, height);
  }

  _drawBrush(coord, color) {
    const size = this.brushSize;
    const offset = Math.floor(size / 2);

    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        this.canvas.setPixel(coord.x + dx - offset, coord.y + dy - offset, color);
      }
    }
  }

  _drawLinePixels(x0, y0, x1, y1, color) {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this._drawBrush({ x: x0, y: y0 }, color);

      if (x0 === x1 && y0 === y1) break;

      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  _floodFill(startX, startY, fillColor) {
    const targetColor = this.canvas.getPixel(startX, startY);
    const gridSize = this.canvas.getCanvasSize();

    if (targetColor === fillColor) return;

    const stack = [[startX, startY]];
    const visited = new Set();

    while (stack.length > 0) {
      const [x, y] = stack.pop();
      const key = `${x},${y}`;

      if (visited.has(key)) continue;
      if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) continue;

      const currentColor = this.canvas.getPixel(x, y);
      if (currentColor !== targetColor) continue;

      visited.add(key);
      this.canvas.setPixel(x, y, fillColor);

      stack.push([x + 1, y]);
      stack.push([x - 1, y]);
      stack.push([x, y + 1]);
      stack.push([x, y - 1]);
    }
  }

  _pickColor(coord) {
    const color = this.canvas.getPixel(coord.x, coord.y);
    if (color && this.palette) {
      this.palette.setColor(color);
      this.onPickColor(color);
    }
  }

  _drawRectangle(filled, color) {
    if (!this.selectionStart || !this.selectionEnd) return;

    const startX = Math.min(this.selectionStart.x, this.selectionEnd.x);
    const startY = Math.min(this.selectionStart.y, this.selectionEnd.y);
    const endX = Math.max(this.selectionStart.x, this.selectionEnd.x);
    const endY = Math.max(this.selectionStart.y, this.selectionEnd.y);

    if (filled) {
      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
          this.canvas.setPixel(x, y, color);
        }
      }
    } else {
      for (let x = startX; x <= endX; x++) {
        this.canvas.setPixel(x, startY, color);
        this.canvas.setPixel(x, endY, color);
      }
      for (let y = startY; y <= endY; y++) {
        this.canvas.setPixel(startX, y, color);
        this.canvas.setPixel(endX, y, color);
      }
    }
  }

  _drawCircle(filled, color) {
    if (!this.selectionStart || !this.selectionEnd) return;

    const centerX = Math.floor((this.selectionStart.x + this.selectionEnd.x) / 2);
    const centerY = Math.floor((this.selectionStart.y + this.selectionEnd.y) / 2);
    const radiusX = Math.abs(this.selectionEnd.x - this.selectionStart.x) / 2;
    const radiusY = Math.abs(this.selectionEnd.y - this.selectionStart.y) / 2;
    const radius = Math.max(radiusX, radiusY);

    if (radius < 1) {
      this.canvas.setPixel(centerX, centerY, color);
      return;
    }

    if (filled) {
      for (let y = Math.floor(centerY - radius); y <= Math.ceil(centerY + radius); y++) {
        for (let x = Math.floor(centerX - radius); x <= Math.ceil(centerX + radius); x++) {
          const dx = (x - centerX) / radius;
          const dy = (y - centerY) / radius;
          if (dx * dx + dy * dy <= 1) {
            this.canvas.setPixel(x, y, color);
          }
        }
      }
    } else {
      let x = 0;
      let y = Math.round(radius);
      let d = 1 - y;

      while (x <= y) {
        const points = [
          [centerX + x, centerY + y],
          [centerX - x, centerY + y],
          [centerX + x, centerY - y],
          [centerX - x, centerY - y],
          [centerX + y, centerY + x],
          [centerX - y, centerY + x],
          [centerX + y, centerY - x],
          [centerX - y, centerY - x]
        ];

        points.forEach(([px, py]) => this.canvas.setPixel(px, py, color));

        if (d < 0) {
          d += 2 * x + 3;
        } else {
          d += 2 * (x - y) + 5;
          y--;
        }
        x++;
      }
    }
  }

  _drawLine(x0, y0, x1, y1, color) {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.canvas.setPixel(x0, y0, color);

      if (x0 === x1 && y0 === y1) break;

      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
  }
}

export default ToolManager;
