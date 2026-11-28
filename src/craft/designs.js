/**
 * The team's fourteen patterns, and the case styles built from them.
 *
 * Pattern numbering follows the pattern zip (1-14); names are the team's own labels from the cup
 * poster. The case styles are finished 3D models and textures from the style packs:
 *   phone  iPhone17PM-四种风格提案-20261030.zip (case-only GLBs, public/models/cases/<id>.glb)
 *   pods   the AirPods black-gold model (public/models/airpods-chu.glb) and five retextured
 *          styles (public/pods/<id>/), from WorkBuddy 2026-10-30
 * Names, captions and notes are the packs' own; `sources` are the zip patterns each style uses,
 * read from the packs' build scripts.
 */
export const PATTERNS = [
  null,
  { name: '几何方纹', kind: '印章组' },
  { name: '龙凤云纹', kind: '圆形纹样' },
  { name: '同心圆纹', kind: '圆带纹样' },
  { name: '凤鸟纹', kind: '动物纹样' },
  { name: '鸟舟纹', kind: '图像组合' },
  { name: '对鸟纹', kind: '对称纹样' },
  { name: '团窠云纹', kind: '圆形纹样' },
  { name: 'S 形云纹', kind: '漆器纹样' },
  { name: '几何纹', kind: '器物纹样' },
  { name: '连续卷云纹', kind: '连续纹样' },
  { name: '暗纹圆纹', kind: '隐藏纹样' },
  { name: '朱漆云纹', kind: '圆形纹样' },
  { name: '镂空云纹', kind: '复杂纹样' },
  { name: '卷云组合', kind: '组合纹样' },
];

/**
 * Phone cases. `ground` is the print's ground colour (sRGB); `phone` is the iPhone 17 Pro Max colour inside (FINISHES in phone.js), chosen to
 * sit with the case: it shows in the camera window.
 */
export const PHONE_STYLES = [
  {
    id: '01-black-cloud', name: '黑金流云', caption: '01 / BLACK & GOLD', ground: '#11100f', phone: 'blue', sources: [10, 7],
    text: '偏侧一列大云纹，大片留白，左侧一枚小圆印、一道细金线。黑漆地，纹样是金属印金。',
  },
  {
    id: '02-ivory-seal', name: '玉白朱印', caption: '02 / IVORY & SEAL', ground: '#e0dbc7', phone: 'silver', sources: [7, 10],
    text: '玉白釉感的地，正中一枚朱红圆纹，底部一道卷云横纹，像在白瓷上钤了一方朱印。',
  },
  {
    id: '03-red-relief', name: '朱漆暗纹', caption: '03 / TONAL LACQUER', ground: '#520709', phone: 'silver', sources: [10, 5],
    text: '同色卷云铺满朱漆地，只靠深浅和光泽变化才看得见；下角一只小金凤点题。',
  },
  {
    id: '04-bronze-geometry', name: '青铜几何', caption: '04 / PATINA & BRONZE', ground: '#13332b', phone: 'orange', sources: [9],
    text: '对称的器物线纹居中，铜绿为地，纹样是青铜色金属，取楚地青铜器的气质。',
  },
];
export const HERO_PHONE = 0;

/**
 * AirPods cases. `ground` (sRGB) also colours the shell's plain sides; `coat` is clearcoat and its
 * roughness, as tuned in the pack's comparison page. The first is the delivered original, whose
 * textures are inside the model; the rest swap in their own two maps.
 */
export const POD_STYLES = [
  {
    id: '00-original', name: '黑金凤鸟', caption: 'ORIGINAL · 交付原款', ground: null, coat: [.18, .22], sources: [4, 5],
    text: '漆黑地、暖金印纹。正面一只完整的侧立凤鸟，足与尾都保留；盖顶一条横向长凤纹，背面小比例凤鸟，绿色状态灯。',
  },
  {
    id: '01-zhuqi-heiwen', name: '朱漆黑纹', caption: 'CHU VERMILION · 朱地黑纹', ground: '#8e3024', coat: [.62, .10], sources: [2, 4, 6],
    text: '楚墓漆器最基本的配色秩序：朱与黑互为地纹。地色翻成朱漆，纹样改用黑漆线，正面换成圆形双凤适合纹，满月构图。',
  },
  {
    id: '02-motuo', name: '墨拓', caption: 'INK RUBBING · 纸本墨拓', ground: '#928b7c', coat: [0, .5], sources: [10, 11, 7, 14],
    text: '把纹样当拓片处理：宣纸色为地，墨线为纹，去掉金属与清漆。说明这是考据，不是复刻。',
  },
  {
    id: '03-miaojin-yuanwen', name: '黑漆描金 · 圆纹', caption: 'GILT CIRCLE · 圆满构图', ground: '#110f0c', coat: [.55, .09], sources: [7, 4],
    text: '保留黑金基调，正面换成圆形适合纹，纹样沿圆周旋绕。楚漆圆器（奁、盘）上最常见的布局，放在方盒上有「圆中取方」的张力。',
  },
  {
    id: '04-jindi-heifeng', name: '金地黑凤', caption: 'GOLD GROUND · 满金反相', ground: '#966f2e', coat: [.30, .16], sources: [6, 4],
    text: '色谱反相：地是哑金，纹是漆黑。远看一整块金壳，走近才见黑凤；金压到哑光，只吃柔光，不显廉价。',
  },
  {
    id: '05-shoumian-yupai', name: '兽面玉牌', caption: 'TAOTIE PLAQUE · 深青地', ground: '#1f302b', coat: [.55, .10], sources: [9],
    text: '换母题，从凤鸟转到兽面，深青绿地配金色玉牌形兽面。楚墓有青绿彩绘先例但比朱黑少见，属实验性的限定配色。',
  },
];
export const HERO_POD = 0;

/**
 * Apple Watch Ultra 2 woven bands, from WatchUltra2-楚纹表带四款-20261030 (+ its unroll-animation
 * pack). One model (public/models/watch-ultra2.glb, the black-gold band); the others swap the
 * band's colour and roughness maps (public/watch/<id>/). `ground` is the band's ground (sRGB).
 */
export const WATCH_STYLES = [
  {
    id: '01-black-gold', name: '玄墨金凤', caption: '01 / INK & GOLD', ground: '#1e2120', sources: [5],
    text: '黑色编织带，金色凤鸟一只接一只沿带身排开，两侧各一道细金线。',
  },
  {
    id: '02-ivory-red', name: '米白朱印', caption: '02 / IVORY & VERMILION', ground: '#ebe4cf', sources: [7],
    text: '米白织带，朱红圆印间隔排列，两侧窄红边线，像一卷钤了印的素绢。',
  },
  {
    id: '03-red-cloud', name: '绛红金云', caption: '03 / CRIMSON & GOLD', ground: '#86171f', sources: [10],
    text: '深红底色上满铺明金卷云，暗色包边收住两侧，是四款里最繁密的一条。',
  },
  {
    id: '04-jade-bronze', name: '青绿楚纹', caption: '04 / JADE & BRONZE', ground: '#256c5a', sources: [9],
    text: '青绿色织带，铜色对称楚纹成组出现，深绿包边，取青铜器的庄重。',
  },
];
export const HERO_WATCH = 0;
