# 楚凤新生 · GitHub 项目副本

此仓库保存 2026-11-28 本地网页项目的当前版本，包含尚未提交的最新改动、运行资源和只读原始模型。原本地目录与 Git 历史保留不动。本次不更新现有 GitHub Pages 网站。

## 在另一台电脑运行

1. 安装 Node.js、Git 和 Git LFS。
2. 克隆此仓库，进入仓库目录，执行 `git lfs pull`（下载原始模型及大视频）。
3. 执行 `npm install`。
4. 执行 `npm run dev`，访问 http://127.0.0.1:5211/ 。

`npm test` 运行自动检查；`npm run build` 生成 `dist/`。MediaPipe 手势运行库会在 dev/build 前自动从 npm 依赖同步。

`public/models/optimized/` 已随仓库保存，可直接用于网页鉴赏；`source/original-models/` 为 Git LFS 管理的原始只读素材。`source/posters/` 包含海报原片，大体积 MKV 由 Git LFS 管理。请保留原项目的模型署名、素材来源与 AI 使用说明。

`competition-materials/` 中为已整理的全屏截图与短片段资料包。
