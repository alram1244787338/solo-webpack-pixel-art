class HistoryManager {
  constructor(container, options = {}) {
    this.container = container;
    this.maxHistory = options.maxHistory || 50;
    this.undoStack = [];
    this.redoStack = [];
    this.currentIndex = -1;
    this.onUndo = options.onUndo || (() => {});
    this.onRedo = options.onRedo || (() => {});
    this.onJump = options.onJump || (() => {});

    this._init();
  }

  _init() {
    this.container.innerHTML = '';
    this.container.classList.add('history-panel');

    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = '历史记录';
    this.container.appendChild(title);

    const buttons = document.createElement('div');
    buttons.className = 'history-buttons';

    this.undoBtn = document.createElement('button');
    this.undoBtn.innerHTML = '↶ 撤销';
    this.undoBtn.title = '撤销 (Ctrl+Z)';
    this.undoBtn.disabled = true;
    this.undoBtn.addEventListener('click', () => this.undo());

    this.redoBtn = document.createElement('button');
    this.redoBtn.innerHTML = '↷ 重做';
    this.redoBtn.title = '重做 (Ctrl+Y)';
    this.redoBtn.disabled = true;
    this.redoBtn.addEventListener('click', () => this.redo());

    buttons.appendChild(this.undoBtn);
    buttons.appendChild(this.redoBtn);
    this.container.appendChild(buttons);

    this.historyList = document.createElement('div');
    this.historyList.className = 'history-list';
    this.container.appendChild(this.historyList);

    this._updateButtons();
    this._renderList();
  }

  pushState(state, label = '操作') {
    const stateCopy = this._cloneState(state);

    if (this.currentIndex < this.undoStack.length - 1) {
      this.undoStack = this.undoStack.slice(0, this.currentIndex + 1);
    }

    this.redoStack = [];

    this.undoStack.push({
      state: stateCopy,
      label,
      timestamp: Date.now()
    });

    this.currentIndex = this.undoStack.length - 1;

    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
      this.currentIndex--;
    }

    this._updateButtons();
    this._renderList();
  }

  undo() {
    if (!this.canUndo()) return null;

    const currentState = this.undoStack[this.currentIndex];
    if (currentState) {
      this.redoStack.push(currentState);
    }

    this.currentIndex--;
    const prevState = this.undoStack[this.currentIndex];

    this._updateButtons();
    this._renderList();
    this.onUndo(prevState ? prevState.state : null);

    return prevState ? prevState.state : null;
  }

  redo() {
    if (!this.canRedo()) return null;

    const state = this.redoStack.pop();
    this.undoStack.push(state);
    this.currentIndex = this.undoStack.length - 1;

    this._updateButtons();
    this._renderList();
    this.onRedo(state.state);

    return state.state;
  }

  jumpTo(index) {
    if (index < 0 || index >= this.undoStack.length) return null;

    while (this.currentIndex > index) {
      const currentState = this.undoStack[this.currentIndex];
      if (currentState) {
        this.redoStack.push(currentState);
      }
      this.currentIndex--;
    }

    while (this.currentIndex < index) {
      this.currentIndex++;
      if (this.redoStack.length > 0) {
        this.undoStack[this.currentIndex] = this.redoStack.pop();
      }
    }

    const state = this.undoStack[this.currentIndex];
    this._updateButtons();
    this._renderList();
    this.onJump(state ? state.state : null);

    return state ? state.state : null;
  }

  canUndo() {
    return this.currentIndex > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  getCurrentState() {
    if (this.currentIndex < 0 || this.currentIndex >= this.undoStack.length) {
      return null;
    }
    return this.undoStack[this.currentIndex].state;
  }

  reset(initialState = null) {
    this.undoStack = [];
    this.redoStack = [];
    this.currentIndex = -1;

    if (initialState) {
      this.pushState(initialState, '初始状态');
    }

    this._updateButtons();
    this._renderList();
  }

  _updateButtons() {
    this.undoBtn.disabled = !this.canUndo();
    this.redoBtn.disabled = !this.canRedo();
  }

  _renderList() {
    this.historyList.innerHTML = '';

    if (this.undoStack.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'history-item';
      empty.textContent = '暂无历史记录';
      empty.style.cursor = 'default';
      empty.style.opacity = '0.5';
      this.historyList.appendChild(empty);
      return;
    }

    this.undoStack.forEach((item, index) => {
      const div = document.createElement('div');
      div.className = 'history-item';
      if (index === this.currentIndex) {
        div.classList.add('current');
      }

      const stepNum = String(index + 1).padStart(2, '0');
      const time = new Date(item.timestamp).toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });

      div.innerHTML = `<span style="color: var(--text-secondary);">[${stepNum}]</span> ${item.label} <span style="float:right;opacity:0.6;">${time}</span>`;

      div.addEventListener('click', () => {
        this.jumpTo(index);
      });

      this.historyList.appendChild(div);
    });

    this.historyList.scrollTop = this.historyList.scrollHeight;
  }

  _cloneState(state) {
    if (state === null || state === undefined) return null;

    if (state instanceof ImageData) {
      const copy = new ImageData(
        new Uint8ClampedArray(state.data),
        state.width,
        state.height
      );
      return copy;
    }

    if (Array.isArray(state)) {
      return state.map(item => this._cloneState(item));
    }

    if (typeof state === 'object') {
      const clone = {};
      for (const key in state) {
        if (Object.prototype.hasOwnProperty.call(state, key)) {
          clone[key] = this._cloneState(state[key]);
        }
      }
      return clone;
    }

    return state;
  }

  imageDataToJSON(imageData) {
    return {
      __type: 'ImageData',
      width: imageData.width,
      height: imageData.height,
      data: Array.from(imageData.data)
    };
  }

  jsonToImageData(json) {
    if (json && json.__type === 'ImageData') {
      return new ImageData(
        new Uint8ClampedArray(json.data),
        json.width,
        json.height
      );
    }
    return json;
  }
}

export default HistoryManager;
