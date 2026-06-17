export function createTestContainer() {
  const container = document.createElement('div');
  container.id = 'test-container';
  document.body.appendChild(container);
  return container;
}

export function cleanupTestContainer() {
  const container = document.getElementById('test-container');
  if (container) {
    container.remove();
  }
}

export function createMockCanvas(gridSize = 16) {
  const canvas = document.createElement('canvas');
  canvas.width = gridSize;
  canvas.height = gridSize;
  return canvas;
}

export function getPixelFromImageData(imageData, x, y) {
  const idx = (y * imageData.width + x) * 4;
  const r = imageData.data[idx];
  const g = imageData.data[idx + 1];
  const b = imageData.data[idx + 2];
  const a = imageData.data[idx + 3];
  if (a === 0) return null;
  const toHex = (n) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
}

export function countColoredPixels(imageData, color = null) {
  let count = 0;
  for (let i = 0; i < imageData.data.length; i += 4) {
    if (imageData.data[i + 3] > 0) {
      if (color) {
        const { r, g, b } = hexToRgb(color);
        if (imageData.data[i] === r && imageData.data[i + 1] === g && imageData.data[i + 2] === b) {
          count++;
        }
      } else {
        count++;
      }
    }
  }
  return count;
}

export function createSimpleMockCanvas(gridSize = 16) {
  const pixels = new Uint8ClampedArray(gridSize * gridSize * 4);

  const mockCanvas = {
    gridSize,
    zoom: 1,
    _pixels: pixels,

    _getIndex(x, y) {
      return (y * gridSize + x) * 4;
    },

    setPixel(x, y, color) {
      if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) return;
      const idx = this._getIndex(x, y);
      if (color === null || color === 'transparent' || color === '') {
        pixels[idx + 3] = 0;
      } else {
        let r, g, b;
        if (color.startsWith('#')) {
          const rgb = hexToRgb(color);
          r = rgb.r;
          g = rgb.g;
          b = rgb.b;
        } else if (color.startsWith('rgb(')) {
          const match = color.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
          if (match) {
            r = parseInt(match[1]);
            g = parseInt(match[2]);
            b = parseInt(match[3]);
          } else {
            return;
          }
        } else {
          return;
        }
        pixels[idx] = r;
        pixels[idx + 1] = g;
        pixels[idx + 2] = b;
        pixels[idx + 3] = 255;
      }
    },

    getPixel(x, y) {
      if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) return null;
      const idx = this._getIndex(x, y);
      if (pixels[idx + 3] === 0) return null;
      const toHex = (n) => n.toString(16).padStart(2, '0');
      return `#${toHex(pixels[idx])}${toHex(pixels[idx + 1])}${toHex(pixels[idx + 2])}`;
    },

    getImageData() {
      return new ImageData(new Uint8ClampedArray(pixels), gridSize, gridSize);
    },

    putImageData(imageData) {
      for (let i = 0; i < pixels.length && i < imageData.data.length; i++) {
        pixels[i] = imageData.data[i];
      }
    },

    clear() {
      pixels.fill(0);
    },

    getGridSize() {
      return gridSize;
    },

    getCanvasSize() {
      return gridSize;
    },

    getZoom() {
      return this.zoom;
    },

    setZoom(z) {
      this.zoom = z;
    },

    _isValidCoord(x, y) {
      return x >= 0 && x < gridSize && y >= 0 && y < gridSize;
    },

    showSelection() {},
    hideSelection() {},
    showMovingSelection() {}
  };

  return mockCanvas;
}
