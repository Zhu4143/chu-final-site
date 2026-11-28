/**
 * 展区与展品资源目录。
 *
 * 展品使用参考图片及用户提供的 GLB；此文件不包含文物几何建模。
 * 每个 model 对象均为独立配置。真实资源接入方法见 docs/CONTENT-AND-MODELS.md。
 */
export const zones = [
  {
    id: 'central',
    number: '00',
    title: '中央展厅',
    subtitle: 'THE PROLOGUE',
    description: '循着一抹朱红，走入楚风的空间序章。',
    position: [0, 1.65, 11.5],
    target: [0, 1.55, -3],
  },
  {
    id: 'phoenix',
    number: '01',
    title: '凤鸟意象',
    subtitle: 'PHOENIX IMAGERY',
    description: '在凤鸟的曲线与翎羽之间，感受纹样的舒展。',
    position: [-12, 1.65, -1],
    target: [-12, 1.7, -7],
  },
  {
    id: 'craft',
    number: '02',
    title: '漆器工艺',
    subtitle: 'LACQUER & CRAFT',
    description: '以器物影像为引，观看漆色、形制与表面细节。',
    position: [12, 1.65, -1],
    target: [12, 1.7, -7],
  },
  {
    id: 'patterns',
    number: '03',
    title: '纹样演变',
    subtitle: 'PATTERN & RHYTHM',
    description: '让目光沿线条行走，观察纹样的重复与变化。',
    position: [-11, 1.65, -14],
    target: [-11, 1.7, -20],
  },
  {
    id: 'stories',
    number: '04',
    title: '文化叙事',
    subtitle: 'STORIES OF CHU',
    description: '在器物、图像与空间的相遇中，开启新的阅读。',
    position: [11, 1.65, -14],
    target: [11, 1.7, -20],
  },
];

const emptyModel = () => ({
  url: null,
  scale: 1,
  rotation: [0, 0, 0],
  offset: [0, 0, 0],
});

const conceptNote =
  '此图来自用户提供的展厅设计参考包，用于展示视觉方向。它不是经过核验的文物档案照片；器物名称、年代、出土地点及馆藏信息均待补充。';

const suppliedPhotoNote =
  '此图取自当前工作区已有资料，保留原始画面及水印，暂作展品图片参考。图片来源归属、器物名称、年代、尺寸与馆藏信息尚未核验；不据此补写文物档案。';

export const artifacts = [
  {
    id: 'lacquer-box-reference',
    title: '花卉彩绘漆箱 · 修补预览',
    zoneId: 'central',
    image: '/references/lacquer-chest-view-5.png',
    description:
      '黑漆、朱红花卉与描金线条沿箱体展开。本展位使用用户提供的漆箱模型，按六张参考图补齐背面、侧面和箱盖侧沿缺失的彩绘纹理。可环绕观察箱盖、扣饰、提环与底座。',
    metadata: [
      { label: '展示形式', value: '用户模型 · 纹理修补预览' },
      { label: '模型与参考图', value: '用户提供的第三件 GLB 与六张多角度图片' },
      { label: '纹理处理', value: '缺纹板面参照图片进行 AI 辅助补纹' },
      { label: '文物档案', value: '待核验与补充' },
    ],
    detailNote: '模型结构沿用用户提供的 GLB，未重建或生成文物几何。背面、侧面与盖沿缺失的漆纹使用内置生图工具参照用户图片补齐，属于展示用纹理修补，并非考古复原结论。原模型与参考图保持不变；正式器名、年代和馆藏资料待补充。',
    position: [0, 0.85, -3],
    display: {
      width: 2.4,
      height: 1.86,
      // UV 原点在左下角；仅在贴图显示时取景，原始图片保持不变。
      uv: [22/1254,161/1254,1235/1254,1100/1254],
    },
    model: {
      url: '/models/user-supplied/57b0b91872a67eef2c7ffbaa26974297.glb',
      displayUrl:'/models/optimized/57b0b91872a67eef2c7ffbaa26974297.glb',
      surfaceIndex:'/models/optimized/57b0b91872a67eef2c7ffbaa26974297.bvh',
      scale: 3, rotation: [0,0,0], offset: [0,0,0],
      lacquerRepair: {
        rear: '/models/user-supplied/chest-repair-rear-panel.png',
        side: '/models/user-supplied/chest-repair-side-panel.png',
        band: '/models/user-supplied/chest-repair-lid-band.png',
      },
    },
    inspection: {
      title: '彩绘漆箱', initialView: 'front', fitPadding: 1.1,
      details: [
        { id: 'chest-bouquet', title: '花卉彩绘', position: [.5,.43,.98], radius: .19, view: [0,.10,1], description: '靠近正面花卉与描金线条，观察黑漆底色和纹样的层次。' },
        { id: 'chest-lock', title: '金属扣饰', position: [.5,.79,.99], radius: .10, view: [0,.12,1], description: '查看箱盖与箱身之间的金属扣饰；补纹保留原有金属表面。' },
        { id: 'chest-lid', title: '箱盖纹样', position: [.5,.99,.5], radius: .29, view: [0,1,.55], projection: [0,1,0], description: '从上方观察原有箱盖花卉构图与边沿；拖拽可继续环绕。' },
        { id: 'chest-side', title: '提环与侧纹', position: [.99,.52,.5], radius: .20, view: [1,.12,.1], projection: [1,0,0], description: '侧面狮首提环保留原模型结构，周围缺失的花卉漆纹依照参考图补齐。' },
      ],
    },
  },
  {
    id: 'lacquer-craft-reference',
    title: '雕饰立屏 · 模型预览',
    zoneId: 'craft',
    image: '/models/user-supplied/screen-front-artwork.png',
    description:
      '花鸟画面嵌于雕饰框内，背面保留木质肌理。本展位使用用户提供的立屏模型与正反面图片，可查看画面、框架、侧架与底座。正式器名、年代和文物档案等待后续补充。',
    metadata: [
      { label: '展示形式', value: '用户提供的三维模型' },
      { label: '模型来源', value: '用户提供的第二个 GLB 文件' },
      { label: '画面来源', value: '用户提供的正面花鸟图与背面木纹图' },
      { label: '文物档案', value: '待核验与补充' },
    ],
    detailNote: '三维模型与正反面图片均由用户单独提供。图片投影在原模型的实际表面，原 GLB 和原始图片保持不变。标题仅描述可见造型，不代表已经核验的器物身份、年代或馆藏信息。',
    position: [12, 1, -7],
    display: { width: 1.5, height: 1.5 * (1037 / 781), uv: [238/1254,121/1254,1019/1254,1158/1254] },
    model: {
      url: '/models/user-supplied/d8e7639984bbf294e12cccc7fa5b2d60.glb',
      displayUrl:'/models/optimized/d8e7639984bbf294e12cccc7fa5b2d60.glb',
      surfaceIndex:'/models/optimized/d8e7639984bbf294e12cccc7fa5b2d60.bvh',
      scale: 2.1,
      rotation: [0, 0, 0],
      offset: [0, 0, 0],
      surfaceArtwork: {
        front: { url: '/models/user-supplied/screen-front-artwork.png', rect: [-.195,.264,.390,.499], depth: -.0221, tolerance: .0024, crop: [238/1254,96/1254,781/1254,1037/1254] },
        back: { url: '/models/user-supplied/screen-back-artwork.png', rect: [-.173,.264,.347,.498], depth: -.0359, tolerance: .0016, crop: [239/1254,82/1254,776/1254,1091/1254] },
      },
    },
    inspection: {
      title: '雕饰立屏',
      initialView: 'front',
      fitPadding: 1.1,
      details: [
        { id: 'crest-flower', title: '顶部花饰', position: [.5, .94, .9], radius: .13, view: [0, .14, 1], description: '靠近顶部中央花饰，观察花瓣的层次与周围卷曲线条。' },
        { id: 'frame-border', title: '花鸟屏心', position: [.5, .62, .9], radius: .23, view: [0, .05, 1], description: '查看花鸟画面、屏心与边框之间的关系。' },
        { id: 'side-support', title: '侧架雕饰', position: [.83, .29, .85], radius: .13, view: [.3, .1, 1], description: '观察侧架上的雕饰与支撑结构，拖拽可继续查看侧面。' },
        { id: 'screen-base', title: '底座结构', position: [.87, .055, .9], radius: .14, view: [.24, .1, 1], description: '靠近底部支脚，查看框架落脚处的连接、边沿与装饰。' },
      ],
    },
  },
  {
    id: 'pattern-evolution-reference',
    title: '凤鸟纹样 · 线条参考',
    zoneId: 'patterns',
    image: '/references/07_纹样演变_互动装置.png',
    description:
      '相近的凤鸟图形以不同线条与色彩并置。沿着画面阅读，观察轮廓、转折与疏密所带来的视觉变化。',
    metadata: [
      { label: '展示形式', value: '主题图像' },
      { label: '图片来源', value: '用户提供的多角度参考包 · 图 07' },
      { label: '内容状态', value: '图形设计参考，非年代考证' },
    ],
    detailNote:
      '此图来自用户提供的设计参考包。图中排列及年代文字未经过史料核验，本展位仅展示其中的图形变化，不将其作为真实的纹样断代结论。',
    position: [-11, 1, -20],
    display: { width: 2.45, height: 1.0, uv: [0.279, 0.28, 0.965, 0.864] },
    model: emptyModel(),
  },
  {
    id: 'chu-stories-reference',
    title: '礼乐器物 · 模型预览',
    zoneId: 'stories',
    image: '/references/supplied-photo-3.jpeg',
    description:
      '成对的鸟形与中央圆形构件形成富有节奏的整体。本展位已接入用户提供的三维模型，可结合参考照片查看造型与表面细节。名称、年代与文物资料等待后续补充。',
    metadata: [
      { label: '展示形式', value: '用户提供的三维模型' },
      { label: '模型来源', value: '用户提供的 GLB 文件' },
      { label: '参考图片', value: '当前工作区已有资料 · image3.jpeg' },
      { label: '文物档案', value: '待核验与补充' },
    ],
    detailNote: `${suppliedPhotoNote} 三维模型由用户单独提供，此处的标题为展示用造型描述，正式文物信息待补充。`,
    position: [11, 1, -20],
    display: { width: 1.5, height: 1.5 * (1706 / 1280) },
    model: {
      url: '/models/user-supplied/71bf882148d432633b0fddad0f2e668d.glb',
      displayUrl:'/models/optimized/71bf882148d432633b0fddad0f2e668d.glb',
      surfaceIndex:'/models/optimized/71bf882148d432633b0fddad0f2e668d.bvh',
      scale: 2.4,
      rotation: [0, 0, 0],
      offset: [0, 0, 0],
    },
    inspection: {
      title: '礼乐器物',
      initialView: 'back',
      fitPadding: 1.1,
      details: [
        { id: 'round-surface', title: '中央圆面', position: [.5, .77, .05], radius: .17, view: [0, .05, -1], projection: [0,0,-1], description: '靠近圆形表面，观察色泽、表面质感与边缘的纹饰。' },
        { id: 'bird-head', title: '鸟首造型', position: [.86, .88, .2], radius: .105, view: [.15, .1, -1], projection: [0,0,-1], description: '观察鸟首的轮廓、冠部和颈部转折；拖拽可从侧面继续查看。' },
        { id: 'bird-body', title: '鸟身纹样', position: [.75, .43, .15], radius: .13, view: [.2, .12, -1], projection: [0,0,-1], description: '查看鸟身曲面上的线条、色彩与纹样之间的关系。' },
        { id: 'animal-base', title: '底座兽形', position: [.77, .15, .15], radius: .14, view: [.15, .16, -1], projection: [0,0,-1], description: '观察下部兽形轮廓、连接结构及底座边沿的细部。' },
      ],
    },
  },
  {
    id: 'phoenix-imagery-reference',
    title: '凤鸟承盘漆器 · 顶纹修补',
    zoneId: 'phoenix',
    image: '/references/phoenix-lid-reference.png',
    description: '上部器盖、莲瓣状盘身与鸟形支撑连成一个整体。本展位使用用户提供的第四件 GLB，顶部凤鸟纹依照配套参考图，经内置生图工具生成展示贴图，并投影至原器盖曲面。可环绕观察、展开星点并聚焦细节。',
    metadata: [
      {label:'展示形式',value:'用户模型 · 顶部纹样修补'},
      {label:'模型与图片',value:'用户提供的第四件 GLB 与顶部凤鸟纹参考图'},
      {label:'修补范围',value:'器盖上表面；原几何、盘身与支撑纹理保留'},
      {label:'文物档案',value:'外观暂名，正式器名、年代和来源待核验'},
    ],
    detailNote: '原始 GLB 与参考图单独保留。顶部纹样为依照用户参考图生成的展示用修补，不作为考古复原结论；未重建或生成文物几何。凤鸟承盘漆器为外观描述，正式文物身份待补充。',
    position: [-12,1,-7],
    display: {width:1.8,height:1.8},
    model: {
      url:'/models/user-supplied/443de8b2043b83fd64343c3fc50fd493.glb',
      displayUrl:'/models/optimized/443de8b2043b83fd64343c3fc50fd493.glb',
      surfaceIndex:'/models/optimized/443de8b2043b83fd64343c3fc50fd493.bvh',
      scale:2.1,rotation:[0,0,0],offset:[0,0,0],
      lidArtwork:{url:'/models/user-supplied/phoenix-vessel-lid-albedo-v1.png',center:[-.00066,-.0193],radius:[.402,.411],height:[.815,.84]},
    },
    inspection: {
      title:'凤鸟承盘漆器',initialView:'front',fitPadding:1.12,
      details: [
        {id:'vessel-lid',title:'器盖凤鸟纹',position:[.69,.88,.48],radius:.24,view:[.12,1,.3],projection:[0,1,0],description:'俯看黑漆地上的朱红凤鸟，观察四周环绕的构图。'},
        {id:'vessel-rosette',title:'中央花纹',position:[.5,.995,.5],radius:.11,view:[0,1,.2],projection:[0,1,0],description:'聚焦盖顶中央的花瓣纹，观察同心层次。'},
        {id:'vessel-petals',title:'莲瓣状盘缘',position:[.5,.58,.95],radius:.20,view:[0,.25,1],description:'观察盘缘起伏、相邻瓣形和彩绘的节奏。'},
        {id:'vessel-bird',title:'鸟形支撑',position:[.51,.30,.76],radius:.22,view:[.15,.12,1],description:'靠近鸟首、羽翼和下方支撑，观察造型与承托的关系。'},
      ],
    },
  },
  // 第五件，来自 2026-11-08 交接包（WorkBuddy/Codex 版 cloud-bird-dou）。包里只有网页展示版 GLB：
  // 由原 GLB 150 万面简化到 15 万面、压缩贴图；原始 GLB 不在包内。
  {
    id: 'cloud-bird-dou',
    title: '云鸟漆豆',
    zoneId: 'patterns',
    image: '/references/cloud-bird-dou.jpg',
    description: '沿着器盖、器身与圈足观察云鸟漆豆的完整造型。进入独立鉴赏，可环绕查看漆面、展开表面粒子，并聚焦器物细节。',
    metadata: [
      {label:'器物名称',value:'云鸟漆豆'},
      {label:'展示形式',value:'用户提供的三维模型'},
      {label:'交互方式',value:'环绕观察 · 粒子展开 · 细节聚焦'},
      {label:'年代与馆藏',value:'待补充'},
    ],
    detailNote: '器物名称由用户指定，三维形态和表面材质来自用户提供的 GLB。网页展示版由原模型 150 万面简化为 15 万面（相对误差约 0.04%）并压缩贴图；年代、尺寸与馆藏资料待补充。',
    position: [-11,1,-20],
    display: {width:1.8,height:1.8},
    model: {
      url:'/models/optimized/cloud-bird-dou.glb',
      surfaceIndex:'/models/optimized/cloud-bird-dou.bvh',
      scale:2.4,rotation:[0,0,0],offset:[0,0,0],
    },
    inspection: {
      title:'云鸟漆豆',initialView:'front',fitPadding:1.12,
      details: [
        {id:'dou-cover',title:'器盖纹饰',position:[.5,.88,.83],radius:.23,view:[.18,.8,1],projection:[0,.5,1],description:'从上方查看器盖纹饰与盖缘之间的层次。'},
        {id:'dou-body',title:'器身漆面',position:[.5,.72,.95],radius:.22,view:[0,.2,1],description:'靠近器身，观察漆面色彩、纹样和曲面的变化。'},
        {id:'dou-stem',title:'云鸟纹样',position:[.5,.48,.95],radius:.22,view:[.35,.1,1],description:'沿着器身查看云鸟纹样的线条、色彩与转折。'},
        {id:'dou-base',title:'圈足细节',position:[.5,.1,.8],radius:.2,view:[.25,.2,1],description:'观察器足与底部轮廓，以及表面纹理在边沿的衔接。'},
      ],
    },
  },
];
