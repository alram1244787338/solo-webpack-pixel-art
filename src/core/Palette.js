const PRESET_COLORS = [
  '#000000', '#1D2B53', '#7E2553', '#008751',
  '#AB5236', '#5F574F', '#C2C3C7', '#FFF1E8',
  '#FF004D', '#FFA300', '#FFEC27', '#00E436',
  '#29ADFF', '#83769C', '#FF77A8', '#FFCCAA',
  '#FFFFFF', '#E63946', '#F1FAEE', '#A8DADC',
  '#457B9D', '#1D3557', '#FFBE0B', '#FB5607'
];

const STORAGE_KEY = 'pixel_editor_custom_colors';

class Palette {
  constructor(container, options = {}) {
    this.container = container;
    this.presetColors = [...PRESET_COLORS];
    this.customColors = this._loadCustomColors();
    this.currentColor = options.currentColor || this.presetColors[0];
    this.onColorChange = options.onColorChange || (() => {});
    this.includeEraser = options.includeEraser !== false;

    this._init();
  }

  _init() {
    this.container.innerHTML = '';
    this.container.classList.add('palette');

    this._render();
  }

  _render() {
    const presetTitle = document.createElement('div');
    presetTitle.className = 'section-title';
    presetTitle.textContent = '调色板';
    this.container.appendChild(presetTitle);

    const grid = document.createElement('div');
    grid.className = 'palette-grid';
    this._renderColorGrid(grid, this.presetColors);
    this.container.appendChild(grid);

    if (this.customColors.length > 0) {
      const customTitle = document.createElement('div');
      customTitle.className = 'section-title';
      customTitle.innerHTML = `<span>自定义颜色</span><span style="cursor:pointer;color:var(--danger);" data-action="clear-customs">清空</span>`;
      this.container.appendChild(customTitle);

      const customGrid = document.createElement('div');
      customGrid.className = 'palette-grid';
      this._renderColorGrid(customGrid, this.customColors, true);
      this.container.appendChild(customGrid);
    }

    const customColorSection = document.createElement('div');
    customColorSection.className = 'custom-color';

    this.colorInput = document.createElement('input');
    this.colorInput.type = 'color';
    this.colorInput.value = this.currentColor;

    const addBtn = document.createElement('button');
    addBtn.textContent = '+ 添加到调色板';
    addBtn.addEventListener('click', () => this._addCustomColor(this.colorInput.value));

    customColorSection.appendChild(this.colorInput);
    customColorSection.appendChild(addBtn);
    this.container.appendChild(customColorSection);

    this.colorInput.addEventListener('input', (e) => {
      this.setColor(e.target.value);
    });

    const currentColorSection = document.createElement('div');
    currentColorSection.className = 'current-color';

    this.colorPreview = document.createElement('div');
    this.colorPreview.className = 'color-preview';
    this.colorPreview.style.background = this.currentColor;

    const colorInfo = document.createElement('div');
    colorInfo.className = 'color-info';
    colorInfo.innerHTML = `
      <div>当前颜色</div>
      <div class="color-hex" id="color-hex">${this.currentColor.toUpperCase()}</div>
    `;

    currentColorSection.appendChild(this.colorPreview);
    currentColorSection.appendChild(colorInfo);
    this.container.appendChild(currentColorSection);

    this._bindClearCustoms();
  }

  _renderColorGrid(container, colors, isCustom = false) {
    container.innerHTML = '';

    colors.forEach((color, index) => {
      const swatch = document.createElement('div');
      swatch.className = 'color-swatch';
      swatch.style.background = color;
      swatch.dataset.color = color;
      swatch.dataset.index = index;
      swatch.dataset.custom = isCustom ? 'true' : 'false';
      swatch.title = color;

      if (color === this.currentColor) {
        swatch.classList.add('active');
      }

      swatch.addEventListener('click', (e) => {
        if (e.shiftKey && isCustom) {
          this._removeCustomColor(index);
        } else {
          this.setColor(color);
        }
      });

      if (isCustom) {
        swatch.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          this._removeCustomColor(index);
        });
      }

      container.appendChild(swatch);
    });
  }

  _bindClearCustoms() {
    const clearBtn = this.container.querySelector('[data-action="clear-customs"]');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (confirm('确定要清空所有自定义颜色吗？')) {
          this.customColors = [];
          this._saveCustomColors();
          this._init();
        }
      });
    }
  }

  setColor(color) {
    this.currentColor = color;
    this.colorInput.value = this._normalizeColor(color);
    this.colorPreview.style.background = color;

    const hexEl = document.getElementById('color-hex');
    if (hexEl) {
      hexEl.textContent = this._normalizeColor(color).toUpperCase();
    }

    this.container.querySelectorAll('.color-swatch').forEach(swatch => {
      const swatchColor = swatch.dataset.color;
      swatch.classList.toggle('active', swatchColor === color);
    });

    this.onColorChange(color);
  }

  _addCustomColor(color) {
    const normalized = this._normalizeColor(color);
    const allColors = [...this.presetColors, ...this.customColors].map(c => this._normalizeColor(c));

    if (allColors.includes(normalized)) {
      this.setColor(color);
      return;
    }

    this.customColors.unshift(normalized);
    if (this.customColors.length > 24) {
      this.customColors = this.customColors.slice(0, 24);
    }

    this._saveCustomColors();
    this._init();
    this.setColor(color);
  }

  _removeCustomColor(index) {
    this.customColors.splice(index, 1);
    this._saveCustomColors();
    this._init();
  }

  _loadCustomColors() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  _saveCustomColors() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.customColors));
    } catch {}
  }

  _normalizeColor(color) {
    if (color.startsWith('#') && color.length === 7) {
      return color.toLowerCase();
    }
    if (color.startsWith('#') && color.length === 4) {
      const r = color[1];
      const g = color[2];
      const b = color[3];
      return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }
    return color;
  }

  getColor() {
    return this.currentColor;
  }

  getPresetColors() {
    return [...this.presetColors];
  }

  getCustomColors() {
    return [...this.customColors];
  }

  getAllColors() {
    return [...this.presetColors, ...this.customColors];
  }
}

export default Palette;
