export function createMockCanvasContext(width, height) {
  const pixels = new Uint8ClampedArray(width * height * 4);

  const ctx = {
    _pixels: pixels,
    _width: width,
    _height: height,
    imageSmoothingEnabled: false,

    clearRect(x, y, w, h) {
      for (let py = y; py < y + h; py++) {
        for (let px = x; px < x + w; px++) {
          if (px >= 0 && px < this._width && py >= 0 && py < this._height) {
            const idx = (py * this._width + px) * 4;
            this._pixels[idx] = 0;
            this._pixels[idx + 1] = 0;
            this._pixels[idx + 2] = 0;
            this._pixels[idx + 3] = 0;
          }
        }
      }
    },

    fillRect(x, y, w, h) {
      const fillStyle = this.fillStyle || '#000000';
      let r = 0, g = 0, b = 0, a = 255;

      if (fillStyle.startsWith('#')) {
        r = parseInt(fillStyle.slice(1, 3), 16);
        g = parseInt(fillStyle.slice(3, 5), 16);
        b = parseInt(fillStyle.slice(5, 7), 16);
      } else if (fillStyle.startsWith('rgb(')) {
        const match = fillStyle.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        if (match) {
          r = parseInt(match[1]);
          g = parseInt(match[2]);
          b = parseInt(match[3]);
        }
      }

      for (let py = y; py < y + h; py++) {
        for (let px = x; px < x + w; px++) {
          if (px >= 0 && px < this._width && py >= 0 && py < this._height) {
            const idx = (py * this._width + px) * 4;
            this._pixels[idx] = r;
            this._pixels[idx + 1] = g;
            this._pixels[idx + 2] = b;
            this._pixels[idx + 3] = a;
          }
        }
      }
    },

    getImageData(x, y, w, h) {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const srcX = x + px;
          const srcY = y + py;
          if (srcX >= 0 && srcX < this._width && srcY >= 0 && srcY < this._height) {
            const srcIdx = (srcY * this._width + srcX) * 4;
            const destIdx = (py * w + px) * 4;
            data[destIdx] = this._pixels[srcIdx];
            data[destIdx + 1] = this._pixels[srcIdx + 1];
            data[destIdx + 2] = this._pixels[srcIdx + 2];
            data[destIdx + 3] = this._pixels[srcIdx + 3];
          }
        }
      }
      if (typeof ImageData !== 'undefined') {
        return new ImageData(data, w, h);
      }
      return { data, width: w, height: h };
    },

    putImageData(imageData, x, y) {
      const data = imageData.data;
      const w = imageData.width;
      const h = imageData.height;
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const destX = x + px;
          const destY = y + py;
          if (destX >= 0 && destX < this._width && destY >= 0 && destY < this._height) {
            const destIdx = (destY * this._width + destX) * 4;
            const srcIdx = (py * w + px) * 4;
            this._pixels[destIdx] = data[srcIdx];
            this._pixels[destIdx + 1] = data[srcIdx + 1];
            this._pixels[destIdx + 2] = data[srcIdx + 2];
            this._pixels[destIdx + 3] = data[srcIdx + 3];
          }
        }
      }
    },

    drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh) {
      if (arguments.length === 3) {
        dx = sx; dy = sy;
        sw = image.width; sh = image.height;
        sx = 0; sy = 0;
        dw = sw; dh = sh;
      } else if (arguments.length === 5) {
        dx = sx; dy = sy;
        dw = sw; dh = sh;
        sx = 0; sy = 0;
        sw = image.width; sh = image.height;
      }

      let srcData;
      let srcW, srcH;
      if (image._mockCtx) {
        srcData = image._mockCtx._pixels;
        srcW = image._mockCtx._width;
        srcH = image._mockCtx._height;
      } else if (image.getContext) {
        const imgCtx = image.getContext('2d');
        const imgData = imgCtx.getImageData(0, 0, image.width, image.height);
        srcData = imgData.data;
        srcW = image.width;
        srcH = image.height;
      } else if (image.data) {
        srcData = image.data;
        srcW = image.width || sw;
        srcH = image.height || sh;
      } else {
        return;
      }

      for (let py = 0; py < dh; py++) {
        for (let px = 0; px < dw; px++) {
          const destX = dx + px;
          const destY = dy + py;

          const srcX = Math.floor(sx + (px / dw) * sw);
          const srcY = Math.floor(sy + (py / dh) * sh);

          if (destX >= 0 && destX < this._width && destY >= 0 && destY < this._height &&
              srcX >= 0 && srcX < srcW && srcY >= 0 && srcY < srcH) {
            const destIdx = (destY * this._width + destX) * 4;
            const srcIdx = (srcY * srcW + srcX) * 4;
            this._pixels[destIdx] = srcData[srcIdx];
            this._pixels[destIdx + 1] = srcData[srcIdx + 1];
            this._pixels[destIdx + 2] = srcData[srcIdx + 2];
            this._pixels[destIdx + 3] = srcData[srcIdx + 3];
          }
        }
      }
    },

    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fill() {},
    arc() {},
    ellipse() {},
    rect() {},
    strokeRect() {},
    strokeStyle: '',
    fillStyle: '#000000',
    lineWidth: 1,
    setLineDash() {}
  };

  return ctx;
}

export function createMockCanvas(width, height) {
  const ctx = createMockCanvasContext(width, height);
  const canvas = {
    width,
    height,
    style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    _mockCtx: ctx,
    addEventListener: () => {},
    removeEventListener: () => {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {} },
    appendChild: () => {},
    removeChild: () => {}
  };
  return canvas;
}

export function installPixelCanvasMock() {
  const originalCreateElement = document.createElement.bind(document);

  document.createElement = function(tagName) {
    const el = originalCreateElement(tagName);

    if (tagName.toLowerCase() === 'canvas') {
      const width = parseInt(el.width || 300);
      const height = parseInt(el.height || 150);
      const ctx = createMockCanvasContext(width, height);

      el.getContext = (type) => {
        if (type === '2d') return ctx;
        return null;
      };

      el._mockCtx = ctx;

      Object.defineProperty(el, 'width', {
        configurable: true,
        get() { return ctx._width; },
        set(v) {
          ctx._width = v;
          ctx._pixels = new Uint8ClampedArray(v * ctx._height * 4);
        }
      });

      Object.defineProperty(el, 'height', {
        configurable: true,
        get() { return ctx._height; },
        set(v) {
          ctx._height = v;
          ctx._pixels = new Uint8ClampedArray(ctx._width * v * 4);
        }
      });
    }

    return el;
  };

  return () => {
    document.createElement = originalCreateElement;
  };
}
