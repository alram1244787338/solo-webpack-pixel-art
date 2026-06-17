class LayerManager {
  constructor(container, options = {}) {
    this.container = container;
    this.gridSize = options.gridSize || 16;
    this.layers = [];
    this.activeLayerId = null;
    this.layerIdCounter = 0;
    this.onLayerChange = options.onLayerChange || (() => {});
    this.onActiveLayerChange = options.onActiveLayerChange || (() => {});
    this.onLayerDataChange = options.onLayerDataChange || (() => {});

    this._init();
    this._createDefaultLayers();
  }

  _init() {
    this.container.innerHTML = '';
    this.container.classList.add('layers-panel');

    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = '图层';
    this.container.appendChild(title);

    const header = document.createElement('div');
    header.className = 'layers-header';

    this.addBtn = document.createElement('button');
    this.addBtn.innerHTML = '+ 新建';
    this.addBtn.title = '新建图层';
    this.addBtn.addEventListener('click', () => this.addLayer());

    this.duplicateBtn = document.createElement('button');
    this.duplicateBtn.innerHTML = '📋 复制';
    this.duplicateBtn.title = '复制当前图层';
    this.duplicateBtn.addEventListener('click', () => this.duplicateActiveLayer());

    this.deleteBtn = document.createElement('button');
    this.deleteBtn.innerHTML = '🗑️ 删除';
    this.deleteBtn.title = '删除当前图层';
    this.deleteBtn.addEventListener('click', () => this.deleteActiveLayer());

    header.appendChild(this.addBtn);
    header.appendChild(this.duplicateBtn);
    header.appendChild(this.deleteBtn);
    this.container.appendChild(header);

    this.layersList = document.createElement('div');
    this.layersList.className = 'layers-list';
    this.container.appendChild(this.layersList);
  }

  _createDefaultLayers() {
    this.addLayer('背景', false);
    this.addLayer('图层 1', true);
    this.addLayer('图层 2', true);

    this.setActiveLayer(this.layers[1].id);
  }

  _createLayerData() {
    return new ImageData(this.gridSize, this.gridSize);
  }

  addLayer(name = null, transparent = true) {
    const id = ++this.layerIdCounter;
    const layerName = name || `图层 ${this.layers.length + 1}`;

    const layer = {
      id,
      name: layerName,
      visible: true,
      opacity: 100,
      data: this._createLayerData()
    };

    if (!transparent) {
      const data = layer.data.data;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
        data[i + 3] = 255;
      }
    }

    this.layers.unshift(layer);
    this._render();
    this.onLayerChange('add', layer);
    this.onLayerDataChange();

    return layer;
  }

  duplicateActiveLayer() {
    const activeLayer = this.getActiveLayer();
    if (!activeLayer) return;

    const id = ++this.layerIdCounter;
    const newLayer = {
      id,
      name: activeLayer.name + ' 副本',
      visible: true,
      opacity: activeLayer.opacity,
      data: new ImageData(
        new Uint8ClampedArray(activeLayer.data.data),
        activeLayer.data.width,
        activeLayer.data.height
      )
    };

    const activeIndex = this.layers.findIndex(l => l.id === activeLayer.id);
    this.layers.splice(activeIndex, 0, newLayer);
    this.setActiveLayer(id);
    this._render();
    this.onLayerChange('duplicate', newLayer);
    this.onLayerDataChange();
  }

  deleteActiveLayer() {
    if (this.layers.length <= 1) {
      alert('至少需要保留一个图层！');
      return;
    }

    const activeLayer = this.getActiveLayer();
    if (!activeLayer) return;

    if (!confirm(`确定要删除图层 "${activeLayer.name}" 吗？`)) return;

    const index = this.layers.findIndex(l => l.id === activeLayer.id);
    this.layers.splice(index, 1);

    const newActiveIndex = Math.min(index, this.layers.length - 1);
    this.setActiveLayer(this.layers[newActiveIndex].id);

    this._render();
    this.onLayerChange('delete', activeLayer);
    this.onLayerDataChange();
  }

  setActiveLayer(id) {
    this.activeLayerId = id;
    this._render();
    this.onActiveLayerChange(this.getActiveLayer());
  }

  getActiveLayer() {
    return this.layers.find(l => l.id === this.activeLayerId) || null;
  }

  getLayerById(id) {
    return this.layers.find(l => l.id === id) || null;
  }

  getAllLayers() {
    return [...this.layers];
  }

  getVisibleLayers() {
    return this.layers.filter(l => l.visible);
  }

  toggleVisibility(id) {
    const layer = this.getLayerById(id);
    if (!layer) return;

    layer.visible = !layer.visible;
    this._render();
    this.onLayerChange('visibility', layer);
    this.onLayerDataChange();
  }

  setOpacity(id, opacity) {
    const layer = this.getLayerById(id);
    if (!layer) return;

    layer.opacity = Math.max(0, Math.min(100, opacity));
    this._render();
    this.onLayerChange('opacity', layer);
    this.onLayerDataChange();
  }

  renameLayer(id, name) {
    const layer = this.getLayerById(id);
    if (!layer) return;

    layer.name = name;
    this.onLayerChange('rename', layer);
  }

  moveLayerUp(id) {
    const index = this.layers.findIndex(l => l.id === id);
    if (index <= 0) return;

    [this.layers[index], this.layers[index - 1]] = [this.layers[index - 1], this.layers[index]];
    this._render();
    this.onLayerChange('reorder');
    this.onLayerDataChange();
  }

  moveLayerDown(id) {
    const index = this.layers.findIndex(l => l.id === id);
    if (index >= this.layers.length - 1) return;

    [this.layers[index], this.layers[index + 1]] = [this.layers[index + 1], this.layers[index]];
    this._render();
    this.onLayerChange('reorder');
    this.onLayerDataChange();
  }

  setLayerData(id, imageData) {
    const layer = this.getLayerById(id);
    if (!layer) return;

    layer.data = new ImageData(
      new Uint8ClampedArray(imageData.data),
      imageData.width,
      imageData.height
    );

    this._render();
    this.onLayerChange('data', layer);
    this.onLayerDataChange();
  }

  setGridSize(size) {
    const oldSize = this.gridSize;
    this.gridSize = size;

    this.layers.forEach(layer => {
      const newData = new ImageData(size, size);

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = oldSize;
      tempCanvas.height = oldSize;
      tempCanvas.getContext('2d').putImageData(layer.data, 0, 0);

      const destCanvas = document.createElement('canvas');
      destCanvas.width = size;
      destCanvas.height = size;
      const destCtx = destCanvas.getContext('2d');
      destCtx.imageSmoothingEnabled = false;
      destCtx.drawImage(tempCanvas, 0, 0, size, size);

      const scaledData = destCtx.getImageData(0, 0, size, size);
      newData.data.set(scaledData.data);
      layer.data = newData;
    });

    this._render();
    this.onLayerChange('resize');
    this.onLayerDataChange();
  }

  serialize() {
    return {
      gridSize: this.gridSize,
      layers: this.layers.map(l => ({
        id: l.id,
        name: l.name,
        visible: l.visible,
        opacity: l.opacity,
        data: {
          width: l.data.width,
          height: l.data.height,
          data: Array.from(l.data.data)
        }
      })),
      activeLayerId: this.activeLayerId
    };
  }

  deserialize(data) {
    if (!data || !data.layers) return;

    this.gridSize = data.gridSize || 16;
    this.layers = data.layers.map(l => ({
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
    this.activeLayerId = data.activeLayerId;
    this.layerIdCounter = Math.max(...this.layers.map(l => l.id));

    this._render();
    this.onLayerChange('deserialize');
    this.onLayerDataChange();
  }

  mergeAllVisible() {
    const canvas = document.createElement('canvas');
    canvas.width = this.gridSize;
    canvas.height = this.gridSize;
    const ctx = canvas.getContext('2d');

    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i];
      if (!layer.visible) continue;

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = this.gridSize;
      tempCanvas.height = this.gridSize;
      tempCanvas.getContext('2d').putImageData(layer.data, 0, 0);

      ctx.globalAlpha = layer.opacity / 100;
      ctx.drawImage(tempCanvas, 0, 0);
    }

    ctx.globalAlpha = 1;
    return ctx.getImageData(0, 0, this.gridSize, this.gridSize);
  }

  _render() {
    this.layersList.innerHTML = '';

    this.layers.forEach((layer, index) => {
      const item = document.createElement('div');
      item.className = 'layer-item';
      if (layer.id === this.activeLayerId) {
        item.classList.add('active');
      }

      const thumbnail = document.createElement('div');
      thumbnail.className = 'layer-thumbnail';
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = this.gridSize;
      thumbCanvas.height = this.gridSize;
      const thumbCtx = thumbCanvas.getContext('2d');

      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = this.gridSize;
      bgCanvas.height = this.gridSize;
      const bgCtx = bgCanvas.getContext('2d');
      const tileSize = Math.max(1, Math.floor(this.gridSize / 8));
      for (let y = 0; y < this.gridSize; y++) {
        for (let x = 0; x < this.gridSize; x++) {
          bgCtx.fillStyle = (Math.floor(x / tileSize) + Math.floor(y / tileSize)) % 2 === 0 ? '#ffffff' : '#e0e0e0';
          bgCtx.fillRect(x, y, 1, 1);
        }
      }
      thumbCtx.drawImage(bgCanvas, 0, 0);
      thumbCtx.putImageData(layer.data, 0, 0);

      thumbnail.appendChild(thumbCanvas);

      const info = document.createElement('div');
      info.className = 'layer-info';

      const nameLabel = document.createElement('div');
      nameLabel.className = 'layer-name-label';
      nameLabel.textContent = layer.name;
      nameLabel.title = '双击重命名';
      nameLabel.style.cssText = 'font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = layer.name;
      nameInput.style.display = 'none';
      nameInput.style.cssText = 'width:100%;background:var(--bg-secondary);border:1px solid var(--accent);color:var(--text-primary);font-size:13px;padding:4px 6px;border-radius:4px;outline:none;';

      const startRename = () => {
        nameLabel.style.display = 'none';
        nameInput.style.display = 'block';
        nameInput.focus();
        nameInput.select();
      };

      const finishRename = (save) => {
        if (save) {
          const newName = nameInput.value.trim() || layer.name;
          if (newName !== layer.name) {
            this.renameLayer(layer.id, newName);
          }
        } else {
          nameInput.value = layer.name;
        }
        nameLabel.style.display = 'block';
        nameInput.style.display = 'none';
      };

      nameLabel.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        startRename();
      });

      nameInput.addEventListener('blur', () => {
        finishRename(true);
      });

      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finishRename(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finishRename(false);
        }
      });

      nameInput.addEventListener('click', (e) => {
        e.stopPropagation();
      });

      const opacityWrap = document.createElement('div');
      opacityWrap.className = 'layer-opacity';
      const opacityInput = document.createElement('input');
      opacityInput.type = 'range';
      opacityInput.min = '0';
      opacityInput.max = '100';
      opacityInput.value = layer.opacity;
      const opacityValue = document.createElement('span');
      opacityValue.textContent = layer.opacity + '%';

      opacityInput.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        opacityValue.textContent = val + '%';
        this.setOpacity(layer.id, val);
      });

      opacityWrap.appendChild(opacityInput);
      opacityWrap.appendChild(opacityValue);
      info.appendChild(nameLabel);
      info.appendChild(nameInput);
      info.appendChild(opacityWrap);

      const actions = document.createElement('div');
      actions.className = 'layer-actions';

      const visibilityBtn = document.createElement('button');
      visibilityBtn.innerHTML = layer.visible ? '👁️' : '🚫';
      visibilityBtn.title = '显示/隐藏';
      if (layer.visible) visibilityBtn.classList.add('active');
      visibilityBtn.addEventListener('click', () => this.toggleVisibility(layer.id));

      const upBtn = document.createElement('button');
      upBtn.innerHTML = '⬆️';
      upBtn.title = '上移';
      upBtn.disabled = index === 0;
      upBtn.style.opacity = index === 0 ? '0.3' : '1';
      upBtn.style.cursor = index === 0 ? 'not-allowed' : 'pointer';
      upBtn.addEventListener('click', () => this.moveLayerUp(layer.id));

      const downBtn = document.createElement('button');
      downBtn.innerHTML = '⬇️';
      downBtn.title = '下移';
      downBtn.disabled = index === this.layers.length - 1;
      downBtn.style.opacity = index === this.layers.length - 1 ? '0.3' : '1';
      downBtn.style.cursor = index === this.layers.length - 1 ? 'not-allowed' : 'pointer';
      downBtn.addEventListener('click', () => this.moveLayerDown(layer.id));

      actions.appendChild(visibilityBtn);
      actions.appendChild(upBtn);
      actions.appendChild(downBtn);

      item.appendChild(thumbnail);
      item.appendChild(info);
      item.appendChild(actions);

      item.addEventListener('click', (e) => {
        if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') {
          this.setActiveLayer(layer.id);
        }
      });

      this.layersList.appendChild(item);
    });
  }
}

export default LayerManager;
