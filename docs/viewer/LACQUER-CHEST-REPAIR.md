# 第三件模型：花卉彩绘漆箱 · 2026-10-23

使用内置 `image_gen.imagegen`，依据用户六张参考图生成三张补纹材质，再投影到用户提供 GLB 的原有表面。未使用 CLI、外部模型生成服务或自建文物几何。此为展示用纹理修补，不能作为文物原貌或年代的考据依据。

## 源文件与接入

- 用户源文件：`C:/Users/zhudo/Downloads/57b0b91872a67eef2c7ffbaa26974297.glb`。
- 完整工程副本：`public/models/user-supplied/57b0b91872a67eef2c7ffbaa26974297.glb`，100,363,932 字节，SHA-256 `57bf3607ef8381e63a506e9e092ce790514b27d139e6650cea3e2eb3ce439801`，与用户源文件一致。
- 原 GLB 为 glTF 2.0，822,739 个顶点、1,500,000 个三角面、3 张内嵌 4096×4096 PNG（颜色、法线、金属度／粗糙度），使用 `KHR_materials_specular`。节点原有 90° X 旋转保留。
- 在中央展厅 `lacquer-box-reference` 接入，等比缩放 3，沿用原展台。场景显示宽高深约 2.7775×1.7409×1.8098，底部 Y=0.91、顶部约 2.6509，位于中央玻璃柜内；这些不是文物实测尺寸。
- 六张原参考图片完整复制为 `public/references/lacquer-chest-view-1.png` 至 `lacquer-chest-view-6.png`。第 5 张用于图文资料与加载回退。
- 每件模型保留自己的资源配置和细节索引。漆箱有花卉彩绘、金属扣饰、箱盖纹样、提环与侧纹四个入口；箱盖和侧面用独立方向投射锚点，避免误落在正面。

## 补纹资源

三张输出均原样复制到工程；显示时用 UV 取景，不覆盖原图。补纹通过 `src/catalog.js` 的 `model.lacquerRepair` 独立配置，`src/lacquer-repair.js` 负责显示。原 GLB 未重写；完整运行外观由 GLB、这三张材质和上述表面配置共同组成。

| 工程文件 | 原始分辨率 | 字节数 | 用途 |
| --- | --- | --- | --- |
| `public/models/user-supplied/chest-repair-rear-panel.png` | 1922×818 | 2,924,575 | 背面缺失花卉与开光纹 |
| `public/models/user-supplied/chest-repair-side-panel.png` | 1510×1041 | 3,133,433 | 左右两侧的花卉、开光与角纹 |
| `public/models/user-supplied/chest-repair-lid-band.png` | 2172×724 | 1,391,053 | 四面箱盖侧沿的连续花卉边饰；垂直取景为 0.263–0.663 |

原始生成文件位于 `C:/Users/zhudo/.codex/generated_images/01a15830-e8f4-75a0-8e7f-0537bbc6f45c/`，文件名依次为 `exec-b5dcef41-9efe-428b-9ddb-e532f1f69390.png`、`exec-9074b47e-9f91-42f6-bec2-665fcefb57a9.png`、`exec-dd9a5850-4d64-4d02-8148-f5f98c0e38b8.png`。网页不依赖该目录。

## 表面与材质边界

原网格局部 `[x,-z]` 对应背面画面，`[±y,-z]` 对应侧面画面，以深度与法线限制板面并校正观察方向。板面与外框边缘渐变衔接，原正面画面、箱盖顶部和底足沿用源图。提环凸起通过深度排除，金属度排除大部分金属；与板面齐平、原金属度偏低的狮首冠部额外采用局部保护区。

补纹接受同一套灯光、遮挡、绿色扫描与全息处理。原文件高达 2 的镜面色系数被适度降低，非金属漆面提高粗糙度，补纹位置减弱原有木纹法线造成的条纹起伏，金属件保持原色与几何。粒子从同样的模型表面和补纹图片取色；切换中无需重新加载模型或生成贴图。

三件模型第一次鉴赏前一起准备与预热，缓存三套表面粒子、各自细节锚点及六条有向切换轨迹；后续在鉴赏底部直接切换。中途可返回原模型或退出，其他第三件切换按钮在当前两件过渡中暂不可选。窄屏三按钮隐藏次要小字，保留名称与序号。

## 完整生成提示词

### 背面横幅

输入：用户第 6、5、4 张图片作为外观参考。

```text
Use case: precise-object-edit. Asset type: a flat albedo repair texture for the broad rear panel of the exact antique lacquer chest in the reference photographs, for mapping onto the user's existing 3D mesh. Input images 1,2,3 are appearance references, not a request to render the whole chest. Produce ONE perfectly front-facing flat rectangular decorative lacquer PAINTING PANEL, aspect ratio 2.35:1, filling the image edge to edge. Match the reference closely: nearly black warm aged lacquer background, centered bouquet of muted vermilion red peonies, two pale ochre chrysanthemums, subdued dark green curling leaves, thin worn ochre-gold outlines; an enclosing scalloped red and gold cartouche; red floral scroll corner ornaments. Preserve the same aged hand-painted Chinese lacquer style, fine crazing, small scattered worn brown marks and restrained saturation seen in the reference. Delicate crisp floral detail, not blurry. This is just the decorative painted surface, NOT an object photograph: no chest shape, no frame bevels, no feet, no lock, no hinges, no lion head or ring, no hardware, no white background, no perspective, no shadows, no directional highlights, no text, no watermark. Flat even illumination suitable for a base-color texture, 2K detail. Keep a very narrow dark lacquer margin at all edges so it blends into the existing 3D moulding. The gold lines should be muted aged pigment rather than bright glowing metal. Do not add birds, dragons or other motifs.
```

### 侧面板纹

输入：用户第 2、3 张图片，以及本次生成的背面横幅，作为图案与配色参考。

```text
Use case: precise-object-edit. Asset type: flat albedo replacement for the two side panels of the user's existing antique lacquer chest 3D mesh. Images 1 and 2 are reference photographs of the actual desired side pattern; image 3 is the already approved companion rear-panel texture, match its palette and painted scale. Make ONE flat rectangular decorative lacquer PANEL texture, landscape aspect 1.45:1, edge-to-edge without any background. Strictly orthographic front-facing, no perspective or object volume. Recreate the painted side-panel ornament from the reference: muted vermilion and ochre peonies/chrysanthemums with subdued deep green leaves, delicate worn gold outlines, enclosed by a scalloped red and gold cartouche; red floral scroll ornaments at all four corners; warm almost-black aged lacquer with fine wear and sparse brown scratches. Bouquet occupies lower center with some dark breathing space in upper center where the existing real 3D lion ring will sit; do NOT paint the lion or ring or any hardware. Keep clear natural stem and petal detail, same understated aged style as reference, not shiny plastic. No chest geometry, no lid, no feet, no mouldings, no bevel, no cast shadows, no highlight, no white borders, no text, no watermark. Flat even albedo illumination and narrow dark edges for blending into the existing physical frame. Do not invent birds or dragons. Preserve reference color balance rather than making neon or saturated art. 2K detailed texture.
```

提示词中的 approved 指已选定用于配色衔接的前一张生成结果，不代表用户进行了额外验收。

### 箱盖侧沿

输入：用户第 6、5 张图片作为盖沿纹样参考。

```text
Use case: precise-object-edit. Asset: a single flat albedo texture for the NARROW LID EDGE of the exact painted lacquer chest in the references. Recreate the thin horizontal decorated lid band directly below the top panel: warm almost-black worn lacquer ground, small restrained red peony at center, symmetrical curling muted green leaves and vermilion rococo scrolls running horizontally toward red floral corner ornaments, fine aged ochre-gold outlines and thin straight gold border lines along top and bottom. Very long narrow horizontal rectangular texture, aspect about 6:1, fills entire image; this is the decorative flat band only. Even albedo lighting. Match reference muted historical lacquer palette, fine scratches and restrained antique wear. NOT an object: no chest volume, no lid top, no brass locks, no hinges or nail heads, no rings, no hardware, no bevels, no shadows, no reflections, no white space, no perspective, no text. No broad vertical bouquets, just a narrow continuous horizontal floral arabesque with a small central blossom. Make the border meet dark lacquer at the outer edges for 3D mapping.
```
