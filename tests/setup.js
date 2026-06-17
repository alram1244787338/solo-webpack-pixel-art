import { installPixelCanvasMock } from './canvasMock';

let uninstallMock;

if (typeof global.ImageData === 'undefined') {
  global.ImageData = class ImageData {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      if (width instanceof Uint8ClampedArray) {
        this.data = width;
        this.width = height;
        this.height = arguments[2] || (width.length / 4 / height);
      } else {
        this.data = new Uint8ClampedArray(width * height * 4);
      }
    }
  };
}

beforeAll(() => {
  uninstallMock = installPixelCanvasMock();
});

afterAll(() => {
  if (uninstallMock) {
    uninstallMock();
  }
});
