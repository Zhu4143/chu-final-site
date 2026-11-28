# 给接手的 Claude

这是「楚凤新生」最终版网站：粒子滚动叙事（`index.html`）+ 三维文物鉴赏（`viewer.html`）。
一个 Vite 工程、一个服务。先读这一页再动手。

## 跑起来

```bash
npm install
npm run dev      # http://127.0.0.1:5211/
npm test         # 79 项，覆盖鉴赏模块的几何/拾取/克隆与手势判定
```

## 这个包里少了什么

只少了 `source/original-models/`（384 MB，博物馆扫描件的原始 GLB）。它只在**重新生成**
`public/models/optimized/` 的优化模型时才用得到，页面运行完全不需要它。

其余全部齐全：五件文物的 `.glb` + `.bvh`、全部贴图、字体、粒子数据都在。

## 最近做过什么（2026-11）

| 改动 | 涉及文件 | 说明 |
|---|---|---|
| 首屏标题换字形 | `source/title-glyphs/`、`tools/import-title.py`、`public/title-*.png` | 标题是三张纯白遮罩（body 黑漆 / red 朱红 / gold 金线），颜色全在 CSS 里。换字形只需换遮罩，尺寸固定 1439×491 |
| 章节标题换字体 | `src/style.css`、`public/fonts/`、`tools/subset-font.py` | 马善政毛笔楷书（SIL OFL），子集 394 KB。**改了章节文案要重跑子集**，否则新字回落宋体 |
| 换凤鸟标志 + 写字加载动画 | `source/logo/`、`tools/trace-logo.py`、`tools/render-logo-intro.mjs`、`public/logo.svg`、`public/logo/draw.mp4`、`index.html` 加载层、`src/style.css`（.logo-*）、`src/main.js`（reveal） | 标志描成矢量（金色）；加载时逐笔写出（视频播放，避开启动时主线程卡顿），写完流光，再飞入顶栏。`index.html` 里 `<!-- logo-draw -->` 之间由脚本生成 |
| 卷二加“映·动态海报” | `index.html`（#posters）、`src/posters.js`、`src/posters.css`、`tools/import-posters.py`、`public/posters/`、`source/posters/` | 三张团队动态海报：懒加载、AV1/H.264、无缝循环、《漆羽流光》实时抠黑底；原片在 `source/posters/`，改素材重跑脚本即可。原“19 我”顺延为 20 |
| 鉴赏页：第五件「云鸟漆豆」+ 新手势（迁自 2026-11-08 WorkBuddy/Codex 交接包，只取鉴赏部分） | `src/viewer/catalog.js`（末项）、`inspection-history.js`、`public/models/optimized/cloud-bird-dou.*`、`src/viewer/gesture/`、`inspection-gesture.js`、`inspection.js`、`inspection-particles.js`/`-starfield.js`/`-constellation.js`/`-renderer.js`、`main.js`、`public/gesture/recognizer-worker-v3.js`、`tests/viewer/gesture-checks/` | 捏合选点、双手旋转/缩放、握拳/竖拇指切换、液态玻璃光标、彩点磁吸（鼠标也有）、散开粒子缓转、手势说明面板；鉴赏改为按需载入、预取相邻两件。云鸟漆豆模型是包里的 15 万面展示版 |
| 印章换真实印面 | `tools/bake.py`、`source/seal-v2.jpg`、`public/data/seal.bin` | 不再「拿标题字重排版」，改成从印图直接采样。只重烘印章用 `python tools/bake.py 160000 seal` |

## 不要动的地方

- **`src/viewer/`**：文物鉴赏模块，和叙事主页面耦合很浅，动它风险最高。手势逻辑在 `src/viewer/gesture/`，GPU 星点与 CPU 命中点共用 `particle-spin.js`/`magnetic-pointer.js` 的公式，改一边要同步另一边。
- **`main.js` 里的 SEQUENCE / 镜头 KEYS**：章节索引和滚动时间轴一一对应，改顺序会整段错位。
- **`final.ply` 一类的原始扫描件**：项目红线，不覆盖不删。
- **素材分级**：AI 生成的内容标「设计探索」，团队纹样标「设计推断」，博物馆实物才写「可靠出处」。
  不要用 AI 内容冒充文物复原。

## 已知瑕疵（想改的话）

- 手机壳章节（第 10 章）四款壳的间距 `GAP = .36`，但单个壳宽 0.77，互相重叠一半多，
  相邻那部手机从缝隙里露出来。要改只动 `src/craft/shelf.js` 一处常量，调到 `.7` 左右。
  **注意**：那四款壳是团队款式包原样交付的漆壳，不是这次改的内容，别把材质改掉。
- 窄屏（手机竖屏）下四款陈列的取景没有专门验证过。
- `viewer.html` 在 60 Hz 屏幕上首帧编译较慢（约 2 s），已有预热逻辑但没在低端机上量过。

## 结构速览

```
index.html          叙事主页（16 段章节）
viewer.html         文物鉴赏（独立页面，主页面通过 iframe hand-off）
src/main.js         滚动时间轴、相机、章节编排
src/targets.js      粒子目标（SHAPES）与入场顺序（ORDER）
src/particles.js    GPU 粒子渲染
src/title.js        首屏标题的粒子拼合
src/style.css       全部样式（标题三层遮罩的配色也在这里）
src/craft/          文创产品：手机壳 / 耳机壳 / 表带
tools/bake.py       把三维模型与图案烘成粒子目标（public/data/*.bin）
tools/*.py          素材导入脚本，都可重跑
```
