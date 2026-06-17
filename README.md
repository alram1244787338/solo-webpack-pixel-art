# 🎨 像素画编辑器

一个基于 Webpack + Canvas API 从零搭建的像素画编辑器，提供完整的像素级绘画体验。

---

## ✨ 项目介绍与功能概览

### 核心功能

| 功能 | 说明 |
|------|------|
| **像素画布** | 支持 8×8 ～ 64×64 网格尺寸，可实时切换；支持 4× ～ 80× 缩放 |
| **多图层** | 默认 3 个图层，可新建/复制/删除/重命名/显隐切换，图层完全数据隔离 |
| **工具箱** | 画笔、橡皮、油漆桶、取色器、矩形/圆形选区、矩形/圆形/直线绘制 |
| **调色板** | 24 种预设颜色 + 自定义颜色保存（localStorage 持久化） |
| **选区操作** | 矩形/圆形自由选区，支持复制、剪切、粘贴、移动、删除 |
| **撤销重做** | 最多 50 步历史栈，撤销后编辑会截断后续重做记录 |
| **导入导出** | PNG 图片导出；导入图片自动像素化适配当前画布；项目数据导入导出 |
| **快捷键** | 完整的快捷键支持（工具切换、撤销重做、复制粘贴等） |

### 快捷键一览

| 快捷键 | 功能 |
|--------|------|
| `B` | 切换画笔 |
| `E` | 切换橡皮 |
| `G` | 切换油漆桶 |
| `P` | 切换取色器 |
| `M` | 切换矩形选区 |
| `O` | 切换圆形选区 |
| `Ctrl+Z` | 撤销 |
| `Ctrl+Y` / `Ctrl+Shift+Z` | 重做 |
| `Ctrl+S` | 快速导出 PNG |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | 选区复制 / 剪切 / 粘贴 |
| `Delete` / `Backspace` | 删除选区内容 |
| `Escape` | 取消当前选区 |
| `↑ ↓ ← →` | 微调选区位置（1 像素步长） |

---

## 📁 文件目录结构

```
work/
├── public/
│   └── index.html                  # 入口 HTML，挂载 #app 容器
├── src/
│   ├── index.js                    # 入口文件，PixelArtEditor 主类，组装各模块、绑定事件
│   ├── styles/
│   │   └── styles.scss             # 全局样式（SCSS），含变量、布局、工具、调色板等
│   └── core/
│       ├── PixelCanvas.js          # 画布核心：网格渲染、像素读写、缩放、尺寸变更、棋盘格/网格线
│       ├── ToolManager.js          # 工具管理：画笔/橡皮/油漆桶/取色器/形状绘制、画笔大小调节
│       ├── SelectionManager.js     # 选区管理：矩形/圆形选区创建、移动、复制粘贴、删除
│       ├── LayerManager.js         # 图层管理：新建/复制/删除/重命名/切换/显隐、数据隔离
│       ├── Palette.js              # 调色板：24 预设色、自定义色持久化、当前色显示
│       ├── HistoryManager.js       # 历史记录：撤销/重做/跳转，最多 50 步
│       └── IOManager.js            # 导入导出：PNG 导出、图片像素化导入、项目数据 JSON 导入导出
├── tests/
│   ├── setup.js                    # Jest 初始化：Canvas mock、ImageData polyfill
│   ├── canvasMock.js               # 自定义 Canvas/Context mock（像素级模拟 getImageData/putImageData）
│   ├── testUtils.js                # 测试工具：DOM 容器创建、纯 JS 模拟画布 createSimpleMockCanvas
│   ├── styleMock.js                # CSS/SCSS 模块 stub
│   ├── PixelCanvas.test.js         # PixelCanvas 单元测试（22 个用例）
│   ├── ToolManager.test.js         # ToolManager 单元测试（21 个用例）
│   ├── SelectionManager.test.js    # SelectionManager 单元测试（17 个用例）
│   └── LayerManager.test.js        # LayerManager 单元测试（16 个用例）
├── webpack.config.js               # Webpack 配置（开发/生产、SCSS、图片、dev server 热更新）
├── jest.config.js                  # Jest 配置（jsdom 环境、测试路径匹配、babel 转换）
├── .babelrc                        # Babel 配置（@babel/preset-env）
├── package.json                    # 项目依赖与 npm scripts
└── README.md                       # 本文档
```

---

## 🛠️ 模块说明

### PixelCanvas.js — 像素画布核心

**职责**：封装 Canvas 渲染与像素级读写，对外提供统一的像素操作接口。

| 方法 | 说明 |
|------|------|
| `setPixel(x, y, color)` | 在指定网格坐标绘制一个像素 |
| `getPixel(x, y)` | 读取指定坐标像素颜色（返回 HEX 或 `null` 透明） |
| `drawLine(x0, y0, x1, y1, color, size=1)` | Bresenham 算法绘制像素直线 |
| `floodFill(x, y, targetColor, fillColor)` | 四方向洪水填充算法（油漆桶） |
| `setZoom(zoom)` / `adjustZoom(delta)` | 设置/调整缩放倍率（4–80） |
| `setGridSize(newSize)` | 变更网格尺寸，自动缩放并迁移已有像素 |
| `getImageData()` / `putImageData(imageData)` | 导出/导入压缩到 `gridSize×gridSize` 的像素数据 |
| `clear()` | 清空当前画布 |

### ToolManager.js — 工具管理

**职责**：管理所有绘画工具的激活状态、接收画布 mouse 事件并派发对应像素操作。

| 方法 | 说明 |
|------|------|
| `setTool(toolId)` / `getTool()` | 切换/获取当前工具 |
| `setBrushSize(size)` | 调节画笔大小（1–8 像素） |
| `handleMouseDown/Move/Up(coord)` | 画布鼠标事件入口，内部根据当前工具分发 |

### SelectionManager.js — 选区管理

**职责**：矩形/圆形选区创建、拖拽移动、复制粘贴剪切删除。

| 方法 | 说明 |
|------|------|
| `setSelectionType('rect' \| 'circle')` | 设置选区类型 |
| `handleMouseDown/Move/Up(coord)` | 选区拖拽创建/移动事件入口 |
| `handleKeyDown(e)` | 方向键微调 + Delete 删除 |
| `copySelection()` / `cutSelection()` / `pasteSelection()` | 复制/剪切/粘贴选区内容 |
| `deleteSelection()` | 清空选区区域像素 |
| `clearSelection()` | 取消选区 |
| `hasSelection()` / `getSelection()` | 判断选区存在/获取选区信息 |

**关键算法**：
- **矩形选区**：直接使用包围盒判断
- **圆形选区**：椭圆方程 `dx²/rx² + dy²/ry² ≤ 1` 精确判断每个像素是否在圆内（避免四个角误选）

### LayerManager.js — 图层管理

**职责**：多图层数据存储与切换，确保像素操作只作用于当前激活图层。

| 方法 | 说明 |
|------|------|
| `addLayer(name, transparent)` | 新建图层（默认透明） |
| `duplicateActiveLayer()` | 复制当前图层（含像素数据） |
| `deleteActiveLayer()` | 删除当前图层（保留至少一个） |
| `renameLayer(id, newName)` | 重命名图层 |
| `setActiveLayer(id)` | 切换激活图层（会触发 canvas 重绘 + 选区清除） |
| `toggleVisibility(id)` | 切换图层显示/隐藏 |
| `getActiveLayer()` / `getLayerById(id)` | 获取图层对象（含 `data: ImageData`） |
| `setLayerData(id, imageData)` | 写入图层像素数据 |

### Palette.js — 调色板

**职责**：预设颜色渲染、自定义颜色增删与 localStorage 持久化、当前颜色显示与切换。

| 方法 | 说明 |
|------|------|
| `setColor(color)` | 设置当前绘画颜色 |
| `addCustomColor(color)` | 添加自定义颜色（自动去重 + localStorage 保存） |
| `clearCustomColors()` | 清空所有自定义颜色 |

### HistoryManager.js — 撤销重做

**职责**：基于双栈结构管理历史状态，支持撤销/重做/跳转。

| 方法 | 说明 |
|------|------|
| `pushState(state, label)` | 推入新状态；**若当前不在栈顶，会截断后续重做栈** |
| `undo()` / `redo()` | 撤销/重做一步 |
| `jumpTo(index)` | 跳转到任意历史节点 |
| `canUndo()` / `canRedo()` | 判断是否可撤销/重做 |

### IOManager.js — 导入导出

**职责**：文件读写操作，对接浏览器下载/上传 API。

| 方法 | 说明 |
|------|------|
| `exportPNG()` | 合成所有可见图层为 PNG 并下载 |
| `exportProject()` | 导出 `.json` 项目文件（含所有图层、尺寸、当前激活层） |
| `importImage(file)` | 导入图片，自动按当前画布尺寸像素化 |
| `importProject(file)` | 导入 `.json` 项目文件恢复完整工作区 |

---

## 🎨 工具说明

### 画笔 ✏️
- 左键在画布拖动绘制像素
- 画笔大小可调节（1–8 像素），绘制时会以落点为中心生成 `size×size` 方形像素块
- 连续拖动自动用 Bresenham 算法补全折线，保证无断点

### 橡皮 🧽
- 与画笔操作一致，区别是将像素设为完全透明（`alpha = 0`）
- 同样支持 1–8 像素尺寸调节

### 油漆桶 🪣
- 点击任意像素点，**四方向**（上下左右）连通的同色区域会被替换为当前颜色
- 对角像素不算连通，避免对角线误填充
- 若点击点已是目标颜色，操作安全忽略

### 取色器 💧
- 点击画布任意像素，读取其颜色并设为当前绘画色
- 透明像素返回 `null`，不切换当前色

### 矩形选区 ⬜
- 左键按住拖动框选，松手即创建选区
- 选区内部显示「蚂蚁线」动画边框
- 可拖动选区内部整体移动；方向键微调（1 像素/步）
- 切换到非选区工具会自动取消选区

### 圆形选区 ⭕
- 拖拽方式同矩形选区，但实际选中的是**外接矩形内的椭圆区域**
- 使用椭圆方程精确逐像素判断，四个角的矩形角落不会误选
- 复制粘贴、移动删除等操作与矩形选区完全一致

### 辅助绘图工具（矩形 ⬛ / 圆形 ⚫ / 直线 📏 / 填充矩形 🟦）
- 拖拽绘制形状轮廓或填充
- 支持相同的画笔大小设置

---

## 📚 图层与选区操作

### 图层操作

| 操作 | 方法 |
|------|------|
| 新建图层 | 点击「+ 新建」按钮，或调用 `addLayer()` |
| 复制图层 | 点击「📋 复制」，创建一份当前图层的像素副本 |
| 删除图层 | 点击「🗑️ 删除」→ **弹出确认框** → 确认后删除（至少保留 1 层） |
| 重命名图层 | **双击图层名**进入编辑态，回车或失焦保存 |
| 切换激活图层 | 点击图层卡片任一位置 |
| 显示/隐藏 | 点击图层卡上的眼睛图标 |
| 透明度调节 | 拖动图层卡上的透明度滑块（预览导出时生效） |

### 选区操作

| 操作 | 方法 |
|------|------|
| 创建选区 | 切到「矩形/圆形选区」工具 → 拖拽 |
| 移动选区 | 鼠标按住选区内部拖动；或方向键 1 像素微调 |
| 复制 | Ctrl+C 或「📋 复制」按钮 |
| 剪切 | Ctrl+X 或「✂️ 剪切」按钮（复制 + 清空原区域） |
| 粘贴 | Ctrl+V 或「📥 粘贴」按钮（粘贴到当前激活图层，位置相对原偏移） |
| 删除选区内容 | Delete/Backspace 或「🗑️ 删除」按钮（仅清空格内像素，不取消选区） |
| 取消选区 | Escape 或点击非选区工具或「❌ 取消」按钮 |

> ⚠️ **重要**：切换图层时会自动清除当前选区状态，避免选区残留到其他图层。

---

## 🎨 调色板使用

### 预设颜色
- 内置 24 种经过挑选的像素色（含 PICO-8 调色板 + 常用补充色）
- 点击色块即切换为当前绘画色
- 选中色会有高亮边框

### 自定义颜色
1. 点击颜色选择器 `<input type="color">` 选色
2. 点击「+ 添加到调色板」按钮
3. 颜色出现在「自定义颜色」区域，自动去重
4. 刷新页面后仍然保留（localStorage 持久化）
5. 点击自定义颜色区块右上角「清空」可删除全部自定义色
6. 右键单击自定义色块可单独删除该颜色

### 当前颜色预览
- 调色板底部显示当前选中色的色块 + HEX 值
- 使用取色器拾取时实时同步更新

---

## 🧪 测试说明

### 运行测试

```bash
# 安装依赖（首次使用）
npm install

# 运行所有测试
npm test

# watch 模式（开发时持续监听文件变更）
npm run test:watch

# 覆盖率报告
npm run test:coverage
```

### 测试环境
- **框架**：Jest 29
- **环境**：jest-environment-jsdom（模拟浏览器 DOM）
- **Canvas 模拟**：自定义 `canvasMock.js` 像素级模拟，不依赖 node-canvas
- **ImageData polyfill**：`tests/setup.js` 中补全 jsdom 缺失的 `ImageData` 构造函数
- **CSS/SCSS stub**：`tests/__mocks__/styleMock.js` 忽略样式导入

### 测试覆盖情况

| 测试文件 | 测试用例数 | 覆盖模块 | 主要覆盖场景 |
|----------|-----------|----------|-------------|
| `PixelCanvas.test.js` | 22 | PixelCanvas | 初始化、像素读写、不同尺寸画笔、缩放后像素保留、棋盘格、网格线、尺寸变更、ImageData 导入导出、事件机制 |
| `ToolManager.test.js` | 21 | ToolManager | 画笔单点/连续绘制（size 1/2/3）、橡皮擦除、油漆桶填充封闭/非封闭/对角不连通、取色器、画笔大小调节、工具切换 |
| `SelectionManager.test.js` | 17 | SelectionManager | 矩形/圆形选区创建、圆形方程四角排除、复制粘贴偏移、剪切、删除选区像素、取消选区、方向键微调、剪贴板为空判断、切换工具清除选区 |
| `LayerManager.test.js` | 16 | LayerManager | 默认图层创建、新建/复制/删除图层、重命名、图层切换数据隔离、显隐切换、删除确认、图层像素独立存储互不污染、setGridSize 数据迁移 |

**总计：4 个测试套件，76 个测试用例，全部通过 ✅**

### 关键测试技术点

1. **纯 JS 模拟画布**：`testUtils.js` 中 `createSimpleMockCanvas()` 创建不依赖 DOM 的虚拟画布对象，测试稳定性更高。
2. **像素断言工具**：封装 `createTestCanvas()` + `getPixel()/setPixel()` 辅助函数，用例简洁易读。
3. **对角像素填充测试**：构造 L 形或对角图案验证洪水填充的四方向连通性正确性。
4. **圆形选区方程测试**：验证外接矩形四角（如 `(0,0)`、`(9,0)`）不被选中，圆心附近像素正确选中。
5. **图层隔离测试**：在 A 图层画像素后切到 B 图层再画，断言 A 图层像素未被修改。

---

## 🚀 开发与构建

```bash
# 开发模式（热更新，自动打开浏览器）
npm run dev

# 或使用 start（不自动打开浏览器）
npm start

# 生产构建（输出到 dist/）
npm run build
```

### Webpack 特性
- `babel-loader`：ES6+ 转译，`@babel/preset-env` + `core-js` polyfill
- `sass-loader` + `css-loader` + `style-loader`：SCSS 样式处理（modern-compiler API）
- 资源模块（Asset Modules）：图片自动内联/输出
- `HtmlWebpackPlugin`：自动生成入口 HTML
- `CleanWebpackPlugin`：构建前清理 dist
- `webpack-dev-server`：热更新 + 端口自动寻找（`port: 'auto'`）
- 生产模式自动 code splitting + 压缩
