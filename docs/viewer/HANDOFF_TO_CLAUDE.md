# 楚风新生 · 数字展厅 — Claude Code 技术交接

> 审计日期 2026-10-31。本轮只读核对源码、配置、Git 和既有证据，未安装、构建、跑测试、浏览器或云端写入。历史“通过”只对应记录日期和当时版本；源码存在不等于当前运行通过。新文档与审计快照是本轮唯一写入。

## A. 项目概况

楚文化粒子空间、四件用户GLB近观与真实表面历史阅读。本地前端，无真实馆藏后台；身份未确认时保留有出处的背景与观看分析，不能编造断代/归属。

## B. 技术架构

main.js组装buildGallery/buildExhibits/CameraController/createParticleTransition/createUI/installGlass，catalog为展区/视点/图片/model单一入口。
inspection.js编排renderer、水纹背景、hologram/scan截面、particles/starfield、transfer/motion；history/constellation将亮星绑定表面/文章。gesture管理本地Worker/相机，intent/pointer做稳定与镜像映射。
模型→优化副本/BVH→贴图+补纹取色→表面GPU点场；切区暗场再换相机，鉴赏切换保存进度/速度支持反向。Yun玻璃复用renderer/时钟，V9外层另有site-ui/site-image-field/ui/site-glass。
?inspect=<id>直达，?embed向父页发progress/inspection-ready/closed；5210粒子页依赖该协议。

## C. 已完成功能

固定三维建筑、四个GLB、散聚/巡展、环绕缩放、从零扫描、16主题四色历史星、40000表面粒子、连续切换、本地张掌/握拳/食指选星、水纹调节/预设与Liquid Ore均有源码。
历史docs/VERIFICATION及PERFORMANCE-AND-GLASS记录51项及后续结果，V9接入说明10/30记录展厅77项及集成build。此次未重跑。真实Worker+公开样本captureStream的历史软件验证不能当实手测试。

## D. 当前开发状态

此目录和父“楚凤新生”无本地Git，禁止将自动上溯home的空master当版本。baseline为源码/配置hash；无法判断每个文件提交归属，不能称clean。
活动源码在此，V9/digital-museum与10/26交付为派生副本。10/30默认朱漆+inspect/embed，README仍绿色是文档漂移，本轮不改原README/资产。

## E. 历史问题与解决经验

- 中段停.817s源于散开/重聚空档和镜头平台；transfer改重叠权重保位置/速度，不能用淡出重播替代。
- 首次鉴赏405ms来自环境预计算；移到加载阶段预热，共享准备Promise，采样分段，动画内不重建点场/缓冲/着色器。
- 表面射线遍历慢；离线BVH需与几何匹配、不重排索引，克隆也安装加速。
- 张掌真实分约.60，旧阈值.75不触发；统一.58并保450ms稳定，指尖550ms停留，丢失取消。
- 阅读缩区星点纵向拉长：修活动像素/裁切投影，不逐帧重建目标。
- 展台黑柜与金盖共面z-fighting；柜顶降到盖底.97，盖顶保持1；关阴影/玻璃非根治。
- 水纹矩形分界来自全息底光平面alpha未归零，去掉底光，保扫描/数字雨/轮廓。
证据：VERIFICATION、PERFORMANCE-AND-GLASS、tests/inspection-transfer/renderer/gesture和对应probe。

## F. 技术决策记录

用户GLB真实形体采样，AI仅补纹/明确推测，不替代高精度模型。显示减面是有损约68%，不能称无损；源文件保留。
稀疏不规则星空共用于展开/切换，维持可反向状态；固定视点暗场换位维持同馆关系。
资料窗单独占空间，摄像头明确开启、本地识别并随退出/后台释放；共享光学保DOM文字清晰。

## G. 视觉与交互规范

当前朱漆流光默认，存储键chu.inspection.water.v2阻止旧绿缓存自动覆盖，翡翠水光可切回，用户“我的预设”保留。5颜色+13参数仅作用底景。
40000粒，金/粉/紫/蓝历史星与标题/引线同色；桌面阅读在右、窄屏在下。旋臂/涡流/星环/双回环和常驻冗余控件已否定。
Liquid Ore外层单透镜、透明按钮、微小hover；减少动态效果静止水纹/省略位移。AI补面不标实物认证。

## H. 待办任务及优先级

| 级别 | 目标/文件 | 依赖与验收 |
|---|---|---|
| P0 | 固定源码/派生边界；catalog/build-v9脚本 | hash快照，不用delivery旧版覆盖源码 |
| P1 | 红版+embed+粒子页往返；main/inspection/handoff | 5207/5210双服务，加载/失败/取消/返回释放正常 |
| P1 | 实手/物理手机；gesture/pointer/css | 真实授权、光线/镜像/停留/释放分层记录 |
| P2 | 过时绿色文档整理 | 对照v2，保历史与用户预设 |
| P2 | 移动GPU性能预算 | 当前设备基准，不以headless保证60FPS |

## I. 风险与注意事项

模型/BVH/补纹/法线/采样取色同坐标；改显示模型先核source摘要与索引。render target容量与活动画幅不同，背景不能套错投影。
predev/prebuild复制运行库，优化/索引重建会写资产。npm test列yun-glass，site-glass需单独运行，不能声称包含所有V9测试。
iframe发送postMessage用*，接收方检查origin/source标记，但不是完整event.source窗口认证；公网拓扑变更要重审信任边界，本轮不改代码。
本目录无Git与大量资产，先保全快照。

## J. CC 接手的第一步

读CLAUDE→D/G→MODEL-INSPECTION/PERFORMANCE→任务模块。已有依赖先针对测试/build，再dev核5207/exhibition标题和朱漆默认。
最适合接手是与5210完整往返验收。重建V9前读父work/build-v9-museum.mjs、build-v9-site-ui.mjs，确认输出，避免覆盖馆藏资料。


### CC 兼容性与安全

本轮定向检索该应用范围未发现既有 CLAUDE.md/AGENTS.md、项目 .agents/、.mcp.json；不据此断言全局不存在配置。现有 npm/Python/PowerShell 脚本可复用，但先检查 cwd、依赖、输出和副作用。Codex 专用浏览器/插件/API 与本机绝对路径不能直接视为 CC 功能；复用技术规则和命令，Skills/hooks/MCP 另按 CC 当前格式适配。没有安装工具、修改全局配置、迁移登录态或复制密钥。
