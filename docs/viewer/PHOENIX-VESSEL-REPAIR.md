# 第四件模型：凤鸟器盖纹样修补

2026-10-24，按用户提供的 GLB 与顶部参考图，用内置 `imagegen` 工具生成器盖底色贴图，并接入数字博物馆。“凤鸟承盘漆器”为外观暂名，不是正式器物鉴定。

## 最终资源

- 原始模型副本：`public/models/user-supplied/443de8b2043b83fd64343c3fc50fd493.glb`，99,051,776 bytes。SHA-256 `8c0d6a5344c1f538c94be7d64ed811424756536adc606840011d5d7ef191b79b`，与用户 Downloads 源文件相同。
- 原始参考图副本：`public/references/phoenix-lid-reference.png`，1254×1254。SHA-256 `552b96019d687b9ae7033b063bd457917f68017c8f4359d0f42c82e0543923d4`，与用户 Pictures 源图相同。
- 最终生成贴图：`public/models/user-supplied/phoenix-vessel-lid-albedo-v1.png`，工具实际输出 1254×1254，3,055,315 bytes。SHA-256 `81512e54a1db80d99d07aaaad72f84c19a364cb0615213c2e4ddf572c1637317`。
- 内置工具原始输出：`C:/Users/zhudo/.codex/generated_images/01a15830-e8f4-75a0-8e7f-0537bbc6f45c/exec-47368fee-e89a-4d27-857d-492d69a315e8.png`。已复制进项目，运行不依赖此工作区外路径。没有使用 CLI/API 回退，没有手绘替代纹样。
- 展示副本：`public/models/optimized/443de8b2043b83fd64343c3fc50fd493.glb`，从 1,500,056 面减至 480,016 面，误差界限 `.0004`、锁定网格边界，69,611,720 bytes；内嵌原贴图字节未改变。
- 表面加速索引：同目录 `443de8b2043b83fd64343c3fc50fd493.bvh`，5,887,488 bytes。显示副本与原模型分别保存，后续不能混用不同几何的索引。

## 贴合与范围

`src/lid-artwork.js` 在原网格的局部坐标中投影贴图；没有增加盖面、悬浮平面或生成文物几何。圆心 `[-.00066,-.0193]`、半径 `[.402,.411]`，以 `-z` 为高度。`.815–.84` 的高度羽化与圆缘羽化限定器盖上表面，法线遮罩排除盖底；盘身莲瓣、鸟形支撑和基座保留原始纹理。局部提高粗糙度、降低金属度、减弱原法线贴图与强反光，让新彩绘与曲面一起受光。盖钮和曲面上的原有几何起伏保留。

`surface-artwork.js` 将修补状态同步给鉴赏材质副本。CPU 取色使用同样的投影及遮罩，所以粒子从已修补的纹样散开，再汇聚回来。四件模型按“漆箱 → 立屏 → 礼乐器物 → 凤鸟承盘”循环，保留此前三件的切换顺序。新模型在“凤鸟意象”展柜中显示；显示缩放 `2.1`，宽高深约为 `1.747×2.357×1.785`，底部 Y=1.06，顶部约 Y=3.417，位于原展柜范围内。这是虚拟展陈尺寸，不是文物实测尺寸。

新增四个历史入口：器盖凤鸟纹、中央花纹、莲瓣状盘缘、鸟形支撑。沿用项目既有博物馆来源作同类工艺背景，明确区分当前外观分析与历史比较；新纹样是展示修补，不能用于断代、身份或原始颜料鉴定。

## 完整生成提示词

工具：内置 `image_gen.imagegen`；参考图为用户的 `6455266c-5c3b-4eab-bc37-32e44b23f472.png`，不透明底色。

```text
Use case: precise-object-edit. Asset type: high-resolution square albedo texture for the top curved circular lid of an existing 3D lacquer vessel in a digital museum. Input image 1 is the user's authoritative pattern reference. Produce one 2048x2048 flat orthographic top-down texture, using the exact visual motif from the reference: four elegant curving phoenix birds in a circular arrangement around a centered red and ochre eight-petal floral rosette, fine red-orange and muted gold feather linework, small curling cloud motifs, very dark charcoal-black aged lacquer with fine irregular crackle and subtle worn edges. Follow the reference's bird placement, hand-painted ornamental rhythm and historical worn palette as closely as possible; do not redesign it. Flatten the apparent curvature and lighting of the photograph so this is a diffuse BASE COLOR MAP, not a rendered object or product photograph. The painted design fills a perfect circle centered at 50%,50%, radius 49% of the square; the square outside the circle is the same dark lacquer color, no white border. Central floral circle is flat paint, not a raised knob, no highlights or shadows baked onto it. Even neutral diffuse illumination. No perspective, no new text, no watermark, no invented 3D relief, no bowl sides, no pedestal, no cast shadow. Preserve the balanced four-bird composition from the supplied reference. This image will be projected onto the actual existing mesh with original geometry preserved.
```

## 验证

- 73 项测试通过，包含器盖遮罩对盘身、支撑、盖底及外缘的保护，纹样方向，鉴赏材质副本和粒子同位置取色；生产构建通过。
- `tools/capture-phoenix-model.mjs --baseline` 与正常模式检查原件／修补预览的正面、顶部、斜视与背面，没有浏览器或着色器错误。
- `tools/verify-phoenix-vessel.mjs` 的 13 项浏览器检查通过：正确展厅、优化副本与索引、项目内生成贴图、独立鉴赏、四件顺序、实际拖拽、四颗历史星点、四处细读、窄屏雾化阅读、散开聚入原漆箱及返回、离开鉴赏、无浏览器错误。
- `tools/verify-yun-glass.mjs` 的 24 项既有交互与玻璃回归通过，原有三件模型与历史窗口保持可用。
- 桌面 1413×871、窄屏 390×844，隔离 headless Edge。截图已查看。没有声称实体手机、物理手势或显卡帧率经过本轮验证。

实际场景证据：`phoenix-vessel-verification.json`、`phoenix-model-before.json`、`phoenix-model-after.json`、`screenshots/phoenix-vessel/`。几何与索引证据：`model-optimization.json`、`surface-raycast-performance.json`。

```powershell
node tools/optimize-models.js 443de8b2043b83fd64343c3fc50fd493
node tools/build-surface-indices.js 443de8b2043b83fd64343c3fc50fd493
node tools/capture-phoenix-model.mjs
node tools/verify-phoenix-vessel.mjs
```

