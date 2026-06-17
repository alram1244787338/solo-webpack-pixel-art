class IOManager {
  constructor(container, options = {}) {
    this.container = container;
    this.canvas = options.canvas || null;
    this.layerManager = options.layerManager || null;
    this.onImport = options.onImport || (() => {});
    this.onExport = options.onExport || (() => {});
    this.onShowToast = options.onShowToast || (() => {});

    this._init();
  }

  _init() {
    this.container.innerHTML = '';
    this.container.classList.add('io-panel');

    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = '导入 / 导出';
    this.container.appendChild(title);

    const buttons = document.createElement('div');
    buttons.className = 'io-buttons';

    this.importInput = document.createElement('input');
    this.importInput.type = 'file';
    this.importInput.accept = 'image/*';
    this.importInput.className = 'file-input';
    this.importInput.id = 'pixel-import-input';

    const importBtn = document.createElement('button');
    importBtn.className = 'btn btn-block';
    importBtn.innerHTML = '📥 导入图片';
    importBtn.addEventListener('click', () => this.importInput.click());

    this.importInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        this._handleImport(file);
      }
      e.target.value = '';
    });

    const exportBtn = document.createElement('button');
    exportBtn.className = 'btn btn-block btn-primary';
    exportBtn.innerHTML = '📤 导出 PNG';
    exportBtn.addEventListener('click', () => this.exportPNG());

    const exportScaleTitle = document.createElement('div');
    exportScaleTitle.style.cssText = 'font-size:11px;color:var(--text-secondary);margin-bottom:6px;margin-top:4px;';
    exportScaleTitle.textContent = '导出缩放倍率';

    this.exportScale = document.createElement('select');
    this.exportScale.style.cssText = 'width:100%;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:6px;color:var(--text-primary);padding:8px;font-size:13px;margin-bottom:12px;';
    const scaleOptions = [
      { value: 1, label: '原始尺寸 (1x)' },
      { value: 2, label: '放大 2 倍' },
      { value: 4, label: '放大 4 倍' },
      { value: 8, label: '放大 8 倍' },
      { value: 16, label: '放大 16 倍' },
      { value: 32, label: '放大 32 倍' }
    ];
    scaleOptions.forEach(opt => {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      if (opt.value === 4) option.selected = true;
      this.exportScale.appendChild(option);
    });

    const projectTitle = document.createElement('div');
    projectTitle.style.cssText = 'font-size:11px;color:var(--text-secondary);margin-bottom:6px;margin-top:8px;';
    projectTitle.textContent = '项目文件';

    this.projectInput = document.createElement('input');
    this.projectInput.type = 'file';
    this.projectInput.accept = '.json';
    this.projectInput.className = 'file-input';

    const saveProjectBtn = document.createElement('button');
    saveProjectBtn.className = 'btn btn-block';
    saveProjectBtn.innerHTML = '💾 保存项目';
    saveProjectBtn.addEventListener('click', () => this.saveProject());

    const loadProjectBtn = document.createElement('button');
    loadProjectBtn.className = 'btn btn-block';
    loadProjectBtn.innerHTML = '📂 打开项目';
    loadProjectBtn.addEventListener('click', () => this.projectInput.click());

    this.projectInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        this._handleLoadProject(file);
      }
      e.target.value = '';
    });

    buttons.appendChild(this.importInput);
    buttons.appendChild(importBtn);
    buttons.appendChild(exportScaleTitle);
    buttons.appendChild(this.exportScale);
    buttons.appendChild(exportBtn);
    buttons.appendChild(projectTitle);
    buttons.appendChild(saveProjectBtn);
    buttons.appendChild(loadProjectBtn);
    buttons.appendChild(this.projectInput);

    this.container.appendChild(buttons);
  }

  setCanvas(canvas) {
    this.canvas = canvas;
  }

  setLayerManager(layerManager) {
    this.layerManager = layerManager;
  }

  async _handleImport(file) {
    try {
      const imageData = await this._fileToImageData(file);
      const gridSize = this.canvas ? this.canvas.getCanvasSize() : 16;
      const pixelatedData = this._pixelateImage(imageData, gridSize);

      this.onImport(pixelatedData, file.name);
      this.onShowToast(`图片 "${file.name}" 导入成功！已自动像素化为 ${gridSize}x${gridSize}`, 'success');
    } catch (error) {
      console.error('Import error:', error);
      this.onShowToast('导入失败：' + error.message, 'error');
    }
  }

  _fileToImageData(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        const img = new Image();

        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve(ctx.getImageData(0, 0, img.width, img.height));
        };

        img.onerror = () => reject(new Error('图片加载失败'));
        img.src = e.target.result;
      };

      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsDataURL(file);
    });
  }

  _pixelateImage(sourceImageData, targetSize) {
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = sourceImageData.width;
    sourceCanvas.height = sourceImageData.height;
    sourceCanvas.getContext('2d').putImageData(sourceImageData, 0, 0);

    const targetCanvas = document.createElement('canvas');
    targetCanvas.width = targetSize;
    targetCanvas.height = targetSize;
    const ctx = targetCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const sourceRatio = sourceImageData.width / sourceImageData.height;
    let sw = sourceImageData.width;
    let sh = sourceImageData.height;
    let sx = 0;
    let sy = 0;

    if (sourceRatio > 1) {
      sw = sourceImageData.height;
      sx = (sourceImageData.width - sw) / 2;
    } else if (sourceRatio < 1) {
      sh = sourceImageData.width;
      sy = (sourceImageData.height - sh) / 2;
    }

    ctx.drawImage(
      sourceCanvas,
      sx, sy, sw, sh,
      0, 0, targetSize, targetSize
    );

    const resultData = ctx.getImageData(0, 0, targetSize, targetSize);
    this._quantizeColors(resultData);

    return resultData;
  }

  _quantizeColors(imageData, levels = 32) {
    const data = imageData.data;
    const step = 256 / levels;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
        continue;
      }

      data[i] = Math.min(255, Math.round(data[i] / step) * step);
      data[i + 1] = Math.min(255, Math.round(data[i + 1] / step) * step);
      data[i + 2] = Math.min(255, Math.round(data[i + 2] / step) * step);
      data[i + 3] = 255;
    }
  }

  exportPNG() {
    try {
      let finalImageData;

      if (this.layerManager) {
        finalImageData = this.layerManager.mergeAllVisible();
      } else if (this.canvas) {
        finalImageData = this.canvas.getImageData();
      } else {
        throw new Error('没有可导出的画布数据');
      }

      const scale = parseInt(this.exportScale.value) || 1;
      const size = finalImageData.width * scale;

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = size;
      exportCanvas.height = size;
      const ctx = exportCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = finalImageData.width;
      tempCanvas.height = finalImageData.height;
      tempCanvas.getContext('2d').putImageData(finalImageData, 0, 0);

      ctx.drawImage(tempCanvas, 0, 0, size, size);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `pixel-art-${finalImageData.width}x${finalImageData.height}-${timestamp}.png`;

      const link = document.createElement('a');
      link.download = filename;
      link.href = exportCanvas.toDataURL('image/png');
      link.click();

      this.onExport(filename);
      this.onShowToast(`已导出为 ${filename} (${scale}x)`, 'success');
    } catch (error) {
      console.error('Export error:', error);
      this.onShowToast('导出失败：' + error.message, 'error');
    }
  }

  saveProject() {
    try {
      if (!this.layerManager) {
        throw new Error('图层管理器未初始化');
      }

      const projectData = {
        version: '1.0',
        savedAt: new Date().toISOString(),
        ...this.layerManager.serialize()
      };

      const json = JSON.stringify(projectData, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `pixel-project-${projectData.gridSize}x${projectData.gridSize}-${timestamp}.json`;

      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      link.click();

      URL.revokeObjectURL(url);
      this.onShowToast(`项目已保存为 ${filename}`, 'success');
    } catch (error) {
      console.error('Save project error:', error);
      this.onShowToast('保存项目失败：' + error.message, 'error');
    }
  }

  async _handleLoadProject(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!data.version || !data.layers || !data.gridSize) {
        throw new Error('无效的项目文件格式');
      }

      this.onImport(null, file.name, data);
      this.onShowToast(`项目 "${file.name}" 加载成功！`, 'success');
    } catch (error) {
      console.error('Load project error:', error);
      this.onShowToast('加载项目失败：' + error.message, 'error');
    }
  }
}

export default IOManager;
