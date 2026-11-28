# 楚凤新生 · 粒子滚动与文创 — Claude Code 技术交接

> 审计日期 2026-10-31。本轮只读核对源码、配置、Git 和既有证据，未安装、构建、跑测试、浏览器或云端写入。历史“通过”只对应记录日期和当时版本；源码存在不等于当前运行通过。新文档与审计快照是本轮唯一写入。

## A. 项目概况

独立粒子滚动实验。卷一器→散→纹→鼓→豆→印→归，接手机壳08–10、耳机11–13、表带14–16；卷二馆藏15件、文化故事、项目介绍/来源。README现记录10/31款式扩展，但不代表用户已批准上线或替代V9。

## B. 技术架构

main.js组装targets、particles、grade、title、handoff、volume与craft。SEQUENCE/SHAPES和镜头关键帧构成单一滚动状态；targets读取16字节record的bin与模型贴图取样，屏幕位置配对相邻形态，particles只绑定当前两态纹理。
craft/phone、pods、watch加载真实模型，surface提供扫描/虚影/落墨和表面印纹取样；shelf用独立透明canvas渲染实物陈列、取出和360视图，锁滚动/惯性/Esc返回。
handoff状态idle→focus/load→reveal→inside→return，另一host的5207 iframe回报progress/ready/closed；inside停止本页绘制。volume独立DOM内容。tools烘焙/导入从兄弟素材生成副本。

## C. 已完成功能

已实现160000粒（窄屏或coarse为70000）、多形态滚动、印章字图、4手机/6耳机/4表带陈列、取出/开盖/展开、360惯性、卷二15馆藏与来源，展厅往返及15秒无响应提示，代码可核。
README记录预热后首帧29/3/5ms对旧1.96/.38/1.23s；属于历史局部测量，不保证当前设备。package无test。视频工具存在，成片/全链路此次未核。

## D. 当前开发状态

本目录/父目录无本地Git，不能给提交号或clean；baseline记录35份代码/config hash。当前README详细扩展到文创/卷二；work/particle-before-styles-2026-10-31是旧版备份，非活动根。
当前main已引用watch/volume/handoff，真实功能不只初始7章。tools/video的tts.ps1为旧尝试，当前视频字幕方案无旁白。

## E. 历史问题与解决经验

1. 首次编译/上传纹理卡住1帧：shelf后台compileAsync、包含半透明变体、闲时逐纹理上传、隐藏补阴影；表面取样约8ms让出。
2. Bloom把实物颜色洗掉：实物画独立透明画布，不能合并进粒子composer而不验颜色。
3. 展厅大加载卡住粒子：main用另一host形成不同站点；这是意图而非地址写错，部署须重新设计而不盲统一。
4. 手表原sheen在Three洗灰，watch压至.22；保留纹理/roughness，不随意提亮。
5. 手表模型晚到时用dust占位，ready后替换，不得把占位误报缺功能。
6. 旧compose/海报8+8款被现4/6款式包取代；README指出备份位置。

## F. 技术决策记录

真实模型及印纹表面取样使粒子落在对应墨线，而非任意屏幕点。GPU仅当前两形态绑定减少每帧成本。异步大模型/预热比首屏一次全部阻塞更利于连续滚动。
host隔离服务本机体验，但不是可直接部署公网的架构；前端没有后端。来源信息与模型许可证在README/卷二保留。
文创实物自己的PBR材质上落墨，避免重建近似材质破坏用户款式。

## G. 视觉与交互规范

黑漆/朱/金，标题金线朱红黑漆三层，形态落位顺序与叙事对应；印章右起竖读。文创悬停抬起、点击抽出、Esc回位，360拖动带惯性，reduced-motion抑制飘带/标题粒子/汇聚。
右侧壳/盒/带为章节组，组内高亮。图像/AI补绘/馆方照片/设计推断分列来源，不能拿艺术画面当馆藏照片。
layout按宽度，coarse仅减粒子；触屏笔记本仍可能桌面构图。

## H. 待办任务及优先级

| 级别 | 目标/文件 | 依赖与验收 |
|---|---|---|
| P0 | 保全当前款式与资源依赖；README/tools | 不回退旧work备份，不改源GLB/zip |
| P1 | 16章+卷二完整顺逆/360回归；main/targets/craft | 两服务，载入前后、阶段边界、Esc/锁滚动恢复正确 |
| P1 | 首次出现性能与窄屏；shelf/watch/surface | 当前浏览器长任务、预热未破渲染，不虚报物理FPS |
| P2 | 公网集成拓扑；main/handoff | 先选部署域名/端口与消息信任，HTTPS无硬编码localhost |
| P2 | 可重复回归工具 | 围绕行为/素材契约，不仅镜像实现 |

## I. 风险与注意事项

SEQUENCE/镜头/阈值强耦合，增章同步所有阶段与nav。bin协议、表面印纹与模型坐标/动画须一致。手表约21MB，不能粗暴量化损形。缩放模型要同时验粒子落点/遮罩。
capture工具依赖Chrome/GPU、双服务、音乐/FFmpeg并大量写帧；不当普通测试运行。bak/import会写public和读取外部zip，先查路径。
handoff检查origin+source标记，但无event.source===frame.contentWindow；本轮未修。localhost硬编码不能直接当线上完成。

## J. CC 接手的第一步

读CLAUDE→README当前文创/卷二→main的SEQUENCE/镜头与targets→涉及craft。启动5207展厅，再5210；核标题、主机名与目标模型。
最适合继续是当前版本从首屏到卷二、进入/取消/返回展厅、三类360的分层验收，先记录再局部调整。


### CC 兼容性与安全

本轮定向检索该应用范围未发现既有 CLAUDE.md/AGENTS.md、项目 .agents/、.mcp.json；不据此断言全局不存在配置。现有 npm/Python/PowerShell 脚本可复用，但先检查 cwd、依赖、输出和副作用。Codex 专用浏览器/插件/API 与本机绝对路径不能直接视为 CC 功能；复用技术规则和命令，Skills/hooks/MCP 另按 CC 当前格式适配。没有安装工具、修改全局配置、迁移登录态或复制密钥。
