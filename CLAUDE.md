# 楚凤新生 · 最终版（粒子叙事 + 三维文物鉴赏）

用户认定的主线版本：粒子滚动叙事页 + 三维文物鉴赏页，一个 Vite 项目、一个服务。2026-11-05 由 `../chu-particle-scroll`（粒子页）与 `../chu-digital-museum`（只取独立鉴赏）复制合并而来；**不包含**展厅大厅/展区导航/巡展、原 V9 主站页面，也不要再加回来。两个旧项目与 V9、V10 已于 2026-11-05 按用户要求删除。

## 运行与验收

- `npm.cmd install`、`npm.cmd run dev` → http://127.0.0.1:5211/（鉴赏 /viewer.html）；`npm.cmd test`（79 项，鉴赏模块 + 交接包手势检查）；`npm.cmd run build` → dist（两页）。
- 用 127.0.0.1 打开；粒子页的鉴赏 iframe 刻意用 localhost（同端口）分进程，不能统一主机名。
- 视觉改动必须在真实浏览器里看：顺/逆滚动、手机壳/耳机/表带取出与 360°、进入鉴赏过场与返回、鉴赏页 ← → 切换五件（首次切到某件要先载入）、“资料”弹窗、宽窄屏。后台/隐藏的浏览器标签会暂停 rAF，测动画用前台或无头 Chrome（`tools/video/cdp.mjs`）。

## 结构

- `index.html` + `src/`（main/targets/particles/handoff/title/volume/grade、`craft/` 文创）：粒子页。详见 README 与 `docs/particle/HANDOFF_TO_CLAUDE.md`。
- `viewer.html` + `src/viewer/`：鉴赏页。`main.js`、`viewer-ui.js`、`viewer.css` 是合并时新写/精简的；`inspection*.js`、`artifacts.js`、`catalog.js`、`glass.js`、`surface-*.js` 等原样复制自展厅，`docs/viewer/` 是它们的历史文档（路径按 `src/` → `src/viewer/` 理解）。
- 标志/加载动画：`tools/trace-logo.py` 生成 `public/logo.svg` 与 index.html 中 `<!-- logo-draw -->` 段，`tools/render-logo-intro.mjs` 生成 `public/logo/draw.mp4`；改标志或笔顺重跑这两个脚本，不要手改生成段。
- 卷二·映（动态海报）：`src/posters.js`/`posters.css`，视频由 `tools/import-posters.py` 从 `source/posters/` 原片生成到 `public/posters/`；不要直接把大视频放进 public。
- 2026-11-08 交接包（WorkBuddy/Codex 改的展厅静态包）只迁入了鉴赏部分：第五件「云鸟漆豆」（`catalog.js` 末项，模型只有包里的 15 万面展示版）与新手势（`src/viewer/gesture/`、`inspection-gesture.js`、`public/gesture/recognizer-worker-v3.js`；单手捏合选点、双手旋转/缩放、握拳/竖拇指切换、液态玻璃光标与彩点磁吸、散开粒子缓转）。其余（展厅、粒子页、模型压缩传输）不用。鉴赏改为按需载入：入口只载打开的那件，其余切换时载入并预取相邻两件。`gesture/*.js` 是原样迁入，改动先跑 `tests/viewer/gesture-checks/`。
- 粒子页 ↔ 鉴赏页只靠 `postMessage({source:'chu-museum', type: progress|inspection-ready|inspection-closed|error})` 与 `?inspect=<id>&embed`。
- `public/`：两边资源合在一起，无重名。原始文物 GLB 在 `source/original-models/`（只读，不进构建）；鉴赏加载 `public/models/optimized/*.glb|bvh`。四件大模型的显示副本为便于公网托管（单文件 ≤25MB）又跑了 `tools/viewer/compress-model-textures.js`：只把 PNG 贴图转 JPEG（底色 4096、法线与金属粗糙度 2048），几何与 .bvh 逐字节不变（报告 `docs/model-texture-compression.json`）；重跑 `optimize-models.js` 后须再跑它。

## 高风险（改前先读对应 docs）

- 粒子页：SEQUENCE/阶段索引/镜头 KEYS 同步、手表模型后加载替换形态、着色器与贴图预热（shelf.js warm）、handoff 生命周期。
- 鉴赏页：transfer 状态/速度、renderer 投影裁切、预热 Promise、surface-index 与取色、相机/手势（MediaPipe）释放；手势的选点优先于握拳/拇指切换（suppressSwitch → GestureIntentLatch）、切换期间只暂停推理不关摄像头，GPU 星点（particle-spin GLSL、magnetic shader）与 CPU 命中点（inspection-constellation、MagneticField 偏移）必须同步改。

## 素材与出处（硬性）

- 素材分“可靠出处 / 设计推断 / AI 生成探索”三级，页面“来源”一节与 catalog.js 的说明已按此写；AI 生成的手机壳/耳机壳/表带款式是设计提案，任何地方都不得写成文物复原。
- 文物器名、年代、来源多为“待核验”，不要补写未经核实的信息。CC BY 4.0 模型（表带 polyman、耳机 bashoot）保留署名与修改说明；iPhone 与壳模型许可待用户确认。
- 用户提供的 GLB、贴图、压缩包只读；导入工具只写本项目的派生资源。`tools/import-collection.py` 的来源 V9 已删除，馆藏直接改 `src/collection.json`。

## 执行原则

1. 先理解相关架构和历史问题，再作局部修改。
2. 完成质量、稳定性与可维护性优先于新技术。
3. 保留用户未提交工作和已经验证成功的模块。
4. 视觉任务必须检查真实页面、交互及响应布局。
5. 区分已完成、部分完成、未验证、未知；汇报时说清改了什么、怎么验证、还有什么限制。
6. 用中文回复用户。
