# 楚凤新生 · 最终版（粒子叙事 + 三维文物鉴赏）

一个项目、一个服务，两页：

- `index.html`：粒子滚动叙事页（原 `chu-particle-scroll`）；
- `viewer.html`：三维文物鉴赏页（取自 `chu-digital-museum` 的独立鉴赏，去掉了展厅大厅、展区导航、巡展和原主站页面）。

本项目是 2026-11-05 从这两个项目复制、合并出来的；两个旧项目和原版主站 `楚凤新生V9`、撤回的 `chu-reborn-v10` 已按用户要求于同日删除（先进回收站）。之后的修改都在这里做。


不依赖 AI 视频的滚动叙事页。十六万粒光点随滚动在六种形态间流转，最后回到原处：

| 章 | 形态 | 来源 |
|---|---|---|
| 01 器 | 凤鸟承盘漆器 | 用户 GLB 真实表面取样，器盖颜色沿用展厅的顶纹投影 |
| 02 散 | 星尘 | 每粒 P₁ = P₀ + 固定方向，按项目规范的 progress 插值 |
| 03 纹 | 器盖双凤纹平铺 | `phoenix-vessel-lid-albedo-v1.png`（依参考图补绘，展示用） |
| 04 鼓 | 双鸟圆鼓 | 第二件用户 GLB 的真实表面取样 |
| 05 豆 | 云鸟漆豆 | `deliveries/2026-10-29-海报PS分层/追加两处金线镂空/中央纹样字_追加两处透明.png` |
| 06 印 | 楚凤新生四字印 | `source/chufeng-xinsheng-gpt.webp` 拆字，右起竖读，外加朱边 |
| 07 归 | 回到漆器 | 与 01 相同的点 |

第 07 章「归」之后接文创三章，仍在粒子滚动里：

- **08 绘**：漆器散成光点，铺成手机壳「黑金流云」背面的整幅印纹（放大、压平），像一轴竖画；
- **09 附**：镜头转向侧面，同一批光点收拢贴到手机壳背面（每粒落在自己那笔墨线上），金边的透明壳随之出现，漆色从上往下漫开，前沿一道亮线；
- **10 列**：四款手机壳（黑金流云、玉白朱印、朱漆暗纹、青铜几何）像书一样立在漆木搁板上；悬停抬起，点击抽出转向正面并显示名称、来源纹样、说明和“选这款”，再点或按 Esc 放回。

再往下是耳机壳三章，做法与手机一致：

- **11 展**：手机散回星尘，光点再聚成耳机壳原款「黑金凤鸟」正面的印纹（侧立凤鸟与盖上横纹）；
- **12 合**：镜头转向侧面，光点贴上 AirPods Pro 外壳正面；外壳先是一层金边虚影，内腔与铰链等落墨扫过才出现；
- **13 陈**：六款耳机壳（原款与朱漆黑纹、墨拓、黑漆描金·圆纹、金地黑凤、兽面玉牌）立在两级漆木台阶上；悬停抬起，点击取出并打开盒盖。

再往下是表带三章（Apple Watch Ultra 2 楚纹编织表带）：

- **14 织**：耳机散去，光点聚成一条拉直的表带（「玄墨金凤」的印纹），表带以金边虚影出现、落墨；
- **15 环**：继续下滑，表带按模型自带的展开动画倒放、卷回闭环，环合上后表身从上到下扫描出现；
- **16 佩**：四款（玄墨金凤、米白朱印、绛红金云、青绿楚纹）排成一排，每只下方一行款号与英文名，参照表带包的渲染图；点击（含环中空处）取出，可「拉直看纹样」再「戴回」。

右侧章节栏把文创合并为三项：**壳**（08–10）、**盒**（11–13）、**带**（14–16），点击跳到该组第一章，组内任一章都高亮。

手机、耳机和手表抽出后都可以点「360° 查看」：单独放到画面中央，拖动任意旋转（带惯性）、滚轮缩放，闲置时缓慢自转，Esc 或按钮退出后飞回原位；查看时页面滚动锁定，其余物件、正文与粒子淡出。

之后是“卷二”，内容取自 V9 网页并重新排版：粒子在背后再次散成星尘，前面依次是

- **17 藏**：湖北省博物馆 15 件精选馆藏（馆方照片，可横向拖动，点开看年代、出土地、尺寸与原始记录）；
- **18 述**：文化故事——四个主题、策展引言（标明非史料引文）与流变脉络；
- **19 映**：团队的三张动态海报——《漆羽流光》（竖版，实时抠去黑底，粒子直接融进页面的星尘，左侧随滚动停留）、《漆木彩绘凤鸟盖豆》《虎座鸟架鼓》（横版，细金线装裱）。由模糊中“凝聚”显现、一道金色扫光，循环无缝；默认静音，右下角可开声音（两张横版用原声，《漆羽流光》用按画面生成的配乐）；
- **20 我**：关于我们——初衷、方法、愿景、项目流程与团队分工（未列具体人员）；
- **来源**：按“可靠出处 / 设计推断 / AI 生成探索”说明本页每类素材，并可再次进入粒子鉴赏。

顶部导航可直接跳到序章、馆藏、故事、关于我们。

首屏标题由同一份字形拆成金线、朱红、黑漆三层（`public/title-*.png`），金线流光、朱红流动、鼠标照亮；进场由粒子拼成，下滑时散成光尘。

“进入粒子鉴赏”（及右上角“粒子鉴赏 ↗”）不跳页：粒子收拢居中、金色扫描光扫过，同时在隐藏 iframe 里以 `viewer.html?inspect=…&embed` 打开鉴赏页；鉴赏页回报加载进度，准备好后粒子炸散、鉴赏页淡入。鉴赏页“返回”会倒放回来。15 秒没有回应时提示，并给出新页面打开链接。

## 三维鉴赏页（viewer.html）

五件用户提供的文物模型（凤鸟承盘漆器、彩绘漆箱、雕饰立屏、礼乐器物、云鸟漆豆），直接进入独立鉴赏：环绕观察、展开星点（散开后缓慢自转）、聚焦细节与历史线索、背景（水墨/光效）预设、手势（摄像头，可拒绝），底部 ← → 切换文物，“资料”打开展品档案。`?inspect=<文物 id>` 指定先看哪一件；单独打开时“首页”回到粒子页，嵌在粒子页里时“返回”倒放过场。

- `src/viewer/main.js`：鉴赏页入口（由展厅 main.js 精简：不建展厅、不要相机漫游/巡展/展区转场；模型载入一个不绘制的暂存场景，再交给鉴赏）。**按需载入**：入口只载 `?inspect` 指定的那一件（载入幕显示该件的下载百分比），其余在第一次切到它时载入（底部显示“正在载入…”，当前文物照常显示），打开后空闲时会先下载相邻两件。
- **手势（2026-11-08 交接包迁入）**：`src/viewer/gesture/`（`interaction.js` 手部几何/双手跟踪/动作仲裁/命令锁存，`magnetic-pointer.js` 彩点磁吸与捏合确认，`feedback.js` 预览骨架与操作提示，`liquid-glass-pointer.js` 液态玻璃光标，`particle-spin.js` 散开粒子缓转，`gesture.css`）与 `inspection-gesture.js`（相机/Worker 生命周期）、`public/gesture/recognizer-worker-v3.js`（双手）。动作：单手张掌停稳展开粒子/从细节返回；单手对准彩点后捏合打开细节；双手张掌一起移动旋转；双手捏合拉开/靠近缩放；握拳上一件、竖拇指下一件（选点时不切换，同一手势不连发）。鼠标在粒子散开时也有同样的磁吸光标。页面右上“手势说明”有完整说明。`gesture/*.js` 原样迁入，逻辑未改；检查脚本在 `tests/viewer/gesture-checks/`。
- `src/viewer/viewer-ui.js`、`viewer.css`：载入幕、提示条、展品档案弹窗、无 WebGL 时的说明（标记与样式沿用展厅 ui.js / styles.css 的对应部分）。
- `src/viewer/inspection*.js` 等：鉴赏本体，原样复制自展厅，未改。高风险：transfer 状态/速度、renderer 投影裁切、预热 Promise、surface-index 与取色、相机/手势释放。
- `src/viewer/catalog.js`：文物条目、细节点、说明与出处边界（“外观暂名，正式器名、年代和来源待核验”等），改文字在这里。云鸟漆豆是末项，只有交接包里的网页展示版模型（由原 150 万面简化为 15 万面、压缩贴图；原始 GLB 不在包内，年代与馆藏待补充，细节故事不附出处）。
- `public/models/optimized/`：鉴赏实际加载的优化模型与 BVH 表面索引；`public/models/user-supplied/` 只放修补贴图。**原始 GLB（约 400 MB）在 `source/original-models/`**，只读，不进构建；只有重新生成优化模型时才用到。
- `tools/viewer/`：`sync-gesture-assets.js`（dev/build 前自动把 MediaPipe 运行库拷到 `public/gesture`）、`optimize-models.js`（从 `source/original-models/` 的原始 GLB 重新生成优化模型）、`build-surface-indices.js`（重建 BVH）。
- `tests/viewer/`：鉴赏模块的单元测试，`npm.cmd test`（79 项；`gesture-checks.test.js` 逐个运行交接包的手势检查脚本，只去掉了依赖压缩包内部变量名的几条）。

## 启动

```powershell
npm.cmd install
npm.cmd run dev      # http://127.0.0.1:5211/  （鉴赏页 /viewer.html）
npm.cmd test         # 鉴赏模块单元测试
npm.cmd run build    # 输出 dist/（两页）
```

只需这一个服务。请用 `127.0.0.1` 打开：鉴赏 iframe 用 `localhost`（同端口），两者分属不同站点，浏览器会放进不同进程，鉴赏页加载时不会卡住粒子动画。不要把两边统一成同一个主机名。

## 文件

- `tools/bake.py`：只读取本项目的文物模型（`public/models/optimized`）、贴图与海报素材（海报仍在 `../deliveries`），烘焙 `public/data/*.bin`（各 2.6 MB）。`npm.cmd run bake` 重新生成。
- `src/targets.js`：载入形态、生成星尘、按屏幕位置配对相邻形态，并给每个形态定“落位顺序”（器物自下而上、纹样由内向外、四字逐字）。
- `src/particles.js`：形态存为浮点纹理，按 gl_VertexID 读取；只绑定当前跨越的两个形态，形态多少不影响每帧开销。
- `src/handoff.js`：进入/返回鉴赏页的粒子过场与 iframe 消息。
- `src/title.js`：首屏标题的粒子拼合与消散。
- `tools/import-collection.py`：当初从 `../楚凤新生V9` 只读导入馆藏记录与图片，生成 `src/collection.json` 和 `public/collection/`（约 3 MB）。V9 已删除，这个脚本无法再运行；馆藏数据以 `src/collection.json` 为准，直接改它。
- `tools/import-patterns.py`：只读取团队纹样压缩包，原图存 `source/patterns/raw01-14.png`，生成白色墨线蒙版 `public/patterns/p01-14.png`。编号即压缩包顺序，与手机壳海报的 1–14 一致。
- `tools/import-watch.py`：只读取表带动画包，生成 `public/models/watch-ultra2.glb`（黑金款，表带图改 JPEG、去掉重复图，约 21 MB；其中 16 MB 是几何与五个展开形态，用 meshopt 压缩可再小，但需要下载 gltf-transform）和 `public/watch/<款式>/`、共用透明遮罩 `public/watch/alpha-*.png`。重跑：`python -I tools/import-watch.py <动画 zip> ../work/watch`。
- `tools/import-styles.py`：只读取两个款式包，把手机壳模型拷到 `public/models/cases/<款式>.glb`，耳机模型拷到 `public/models/airpods-chu.glb`，五套耳机贴图缩到 2048 宽放进 `public/pods/<款式>/`。重跑：`python -I tools/import-styles.py <手机款式 zip> <WorkBuddy 目录>`。
- `src/craft/`：文创。
  - `designs.js`：14 种纹样名称，以及 4 款手机壳、6 款耳机壳的名称、说明和来源纹样（取自两个款式包的说明与构建脚本）。
  - `phone.js`：用户提供的 iPhone 17 Pro Max 原模型（`public/models/iphone17promax.glb`，宇宙橙色；银色、深蓝色由橙色机身材质换色），套上款式包里的保护壳模型（与手机同一坐标系，整块相机开窗）。壳的贴图、粗糙度/金属度和清漆全部保留。
  - `pods.js`：WorkBuddy 做的黑金耳机壳（改自 “Air Pods Pro” by bashoot，Sketchfab，CC BY 4.0），自带开合盖动画；其余五款替换印纹图集，素面侧边改为该款底色。
  - `watch.js`：表带包的动画模型（改自 “Apple Watch Ultra 2” by polyman，Sketchfab，CC BY 4.0），只载一个黑金款，其余三款替换表带的颜色和粗糙度图；`Band_Straighten` 动画按滚动驱动展开/卷回，展开时隐藏表身；模型约 21 MB，页面打开后在后台加载，表带的粒子形态载入后才替换进去（之前是星尘）。模型原样的白色 sheen 在 three.js 里会把深色织带洗灰，已压到 0.22。
  - `surface.js`：几件文创共用的出场效果（从上到下扫描成形、金边虚影、落墨、新墨发光、扫光），直接打在模型自己的材质上；也负责从模型印纹贴图上取样粒子。
  - `shelf.js`：书架陈列、抽出交互和共用的 360° 查看，画在独立的透明画布上，不受粒子泛光影响。
    它还负责预热：每件文创第一次出现时要编译着色器、上传贴图，实测手机 1.96 秒、耳机 0.38 秒、手表 1.23 秒卡在一帧里。现在模型一载完就在后台并行编译（含落墨时切换的半透明版本）、空闲时逐张上传贴图、再隐藏画一帧补阴影，首帧降到 29 / 3 / 5 毫秒。粒子取样也每 8 毫秒让出一次主线程。
- 旧的代码拼排版（`compose.js`、海报转录的 8+8 款）已停用，备份在 `../work/particle-before-styles-2026-10-31/`；`docs/case-template.png`、`docs/Codex出图说明.md` 是那一版的出图要求，现已不再使用。
- `tools/video/`：介绍视频的生成工具（不进网页）。
  - `clock.js` 注入页面的虚拟时钟：接管 performance.now、requestAnimationFrame 和 CSS 动画，逐帧推进，所以录制再慢，成片也是均匀的 30 帧。
  - `cdp.mjs`、`page.mjs`：用 Node 自带的 WebSocket 直接驱动 Chrome（无头、显卡渲染，无需安装任何包），设定滚动位置、点击、拖动、截图。
  - `takes.mjs`：按音乐节拍（112.92 BPM，15.064 秒落点）录八段素材到 `../work/video/frames/`；`node tools/video/takes.mjs` 需要本项目的 dev 服务（5211）在运行。
  - `script.json` 文案与出现时间（成片不配音，文案以逐字浮现的字幕呈现）；`tts.ps1` 是早先试的 Windows 语音合成，现已不用。
  - `compose.py` 剪辑：卡点推镜、闪光、色差、震屏、每小节的行楷大字、逐字浮现的文案、片尾标题；音乐淡入淡出，另加合成的上升音和低频重击；`python -I tools/video/compose.py <音乐> <输出.mp4>`。
- `src/volume.js`、`src/volume.css`：卷二的馆藏画廊、展品详情、滚动显现与顶部导航。
- 标志与加载动画：凤鸟标志由团队提供的黑白稿（`source/logo/phoenix-logo.jpg`）描成矢量。`tools/trace-logo.py`（只用 numpy/Pillow：亚像素描边、简化、平滑贝塞尔，保留笔锋尖角）按笔顺写出 `public/logo.svg`（金色渐变，用于顶栏与浏览器标签，鉴赏页加载屏同用）和 `index.html` 加载层里的分笔 SVG（`<!-- logo-draw -->` 之间，勿手改）。加载时 logo 一笔一笔“写”出来：冠羽→头颈→身→两翼→长尾，金线领笔，写完金光扫过、光点沿轮廓流动，加载完成后飞进顶栏。写字这段播放的是 `public/logo/draw.mp4`（73 KB，由 `node tools/render-logo-intro.mjs` 从同一 SVG 逐帧渲染），因为启动时构建粒子会占住主线程约 1.7 秒，SVG 动画会停顿而视频不会；视频放不了时 SVG 自己画（`.is-live`），“减少动态效果”时直接显示静态标志。改笔顺或时长：改 `trace-logo.py` 的 `STROKES`，依次重跑两个脚本。
- `src/posters.js`、`src/posters.css`：卷二·映的动态海报。视频在海报接近屏幕约一屏时才开始加载（粒子页本身完全不受影响），按屏宽选尺寸（桌面/手机）、按浏览器选编码（AV1，否则 H.264），只在画面内播放、离开或切到后台即暂停；“减少动态效果”或省流量模式下只显示定格和播放键。《漆羽流光》（`data-key`）用一个小 WebGL 画布实时把黑底变透明（透明度随亮度），无 WebGL 时退回带羽化边缘的普通视频。
- `tools/import-posters.py`：只读三段原片，原片备份到 `source/posters/`（172 MB，不发布），输出 `public/posters/`（共约 14 MB）：调色（压深黑场以贴合页面）、首尾交叉淡化做成无缝循环（画面与声音一起）、响度统一到 -20 LUFS、两档尺寸 × 两种编码 + 首帧 webp。《漆羽流光》粒子细碎，AV1 反而更大，只出 H.264（桌面 720×1080 约 5.4 MB，手机 540×810 约 1.3 MB）；它没有声音，脚本按画面的聚散（帧间运动量）生成一段 D 羽调五声的配乐（低音持续、粒子沙沙声、高音点滴与拨弦乐句），存于 `source/posters/qiyu-score.wav`。重跑：`python -I tools/import-posters.py source/posters/gaidou.mp4 source/posters/gujia.mp4 source/posters/qiyu.mkv`。
- `src/main.js`、`src/grade.js`：滚动时间轴、镜头关键帧、Bloom 与后期。

手机端自动降为 7 万粒；系统“减少动态效果”时关闭飘带、标题粒子与入场汇聚。

  - 章节标题用**马善政毛笔楷书**（Ma Shan Zheng，SIL OFL，免费商用）。完整字库 5.6 MB 放在
    `source/fonts/`，`tools/subset-font.py` 按页面实际用字子集化成 `public/fonts/mashanzheng-subset.woff2`
    （约 390 KB，1000 余字）。改了文案要重跑一次，否则新字会回落到宋体。
