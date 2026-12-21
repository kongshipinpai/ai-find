'use strict';
/* 孔爱-AI观测站 · 前端交互（全量功能版） */
const $ = (id) => document.getElementById(id);
let DATA = null;
let curCat = '__all__';   // 默认全站总榜（跨分类合并去重），点具体分类再收窄
let curBoard = 'stars';
let newSort = 'time';   // 新上架排序：time=最新上架 / stars=按星标
let searchQuery = '';         // 当前搜索词（非空时全局搜索，忽略分类/榜单）
let refreshTimer = null;      // 后台更新轮询句柄
let refreshDeadline = 0;      // 轮询最晚截止，防无限等
let autoCheckTimer = null;    // 定时检查数据新鲜度
let lastAutoCheckAt = 0;      // 上次自动刷新触发时间
const AUTO_REFRESH_MS = 10 * 60 * 1000; // 与服务端对齐：超过 10 分钟自动静默刷新

/* 存储键 */
const OLD_FAV_KEY = 'kongai_obs_favorites_v1';
const FAV_KEY = 'kongai_obs_favorites_v2';   // { fullName: level } level 1/2/3
const WATCH_KEY = 'kongai_obs_watch_v1';     // [fullName]
const NOTIFIED_KEY = 'kongai_obs_notified_v1'; // [fullName] 已提示过的今日上榜
const GRID_KEY = 'kongai_obs_grid_v1';
const DARK_KEY = 'kongai_obs_dark_v1';
const LANG_KEY = 'kongai_obs_lang_v1';
const ALL_BOARDS = ['stars', 'downloads', 'rising', 'week', 'month', 'velocity'];

/* ---------------- 六语种界面文案 ----------------
   注意：cnName / intro / detail / aiSummary 等来自数据源的中文内容不翻译，
   仅界面框架、按钮、状态、弹层字段标签跟随语言。 */
const LANGS = ['zh', 'en', 'ko', 'ja', 'fr', 'ru'];
const LANG_HTML = { zh: 'zh-CN', en: 'en', ko: 'ko', ja: 'ja', fr: 'fr', ru: 'ru' };
let curLang = 'zh';
let lastDetailItem = null;   // 供切换语言后重绘详情弹层
let devMode = false;         // 开发者榜模式

const I18N = {
  zh: {
    appName: '孔爱-AI观测站', tagline: '全球开源项目实时排行榜',
    searchPlaceholder: '搜索项目名称、简介、标签…', clearSearch: '清除搜索',
    langLabel: '界面语言', themeDark: '切换暗色模式', themeLight: '切换浅色模式',
    refreshNow: '立即更新', refreshTitle: '立即更新数据',
    categories: '项目分类', allBoard: '全站总榜', allBoardDesc: '所有分类合并去重，全站统一排名',
    dailyNew: '每日新上架', dailyNewDesc: '最近 7 天新建的高星项目',
    newDescCount: '最近 7 天 · {0} 个新项目',
    developerBoard: '开发者榜', realtime: '实时热度', realtimeTitle: '最近 1 小时真实涨星（GitHub Archive 事件流）', trending: 'Trending 今日', starEvents: '次 star', noRealtime: '实时数据正在后台获取，稍后重试',
    tokenSetting: '⚙ 设置', tokenNote: '填接口令牌可提升更新频率',
    downloadPath: '下载保存路径', downloadPathLead: '下载的源码 zip 保存到该目录；留空使用默认「下载/孔爱观测站下载」。',
    downloadPathPh: '例如 D:/下载/孔爱观测站', pickFolder: '选择文件夹', savePath: '保存路径',
    pathSaved: '保存路径已更新', pathSaveFail: '保存失败', pathPicked: '已选择文件夹', pathPickFail: '无法打开文件夹选择框，请手动填写路径',
    dlPause: '暂停', dlResume: '继续', dlDelete: '删除', dlPaused: '已暂停', dlDeleted: '已删除',
    dlQuickDone: '下载完成', dlQuickFail: '下载失败：{0}',
    loadMore: '加载更多（还有 {0} 条）', selfLabel: '本软件', sortByTime: '最新上架', sortByStars: '按星标', starOnGithub: '⭐ 去 GitHub 点 Star', dlReleaseDownloading: '正在下载安装包', dlSourceFallback: '该项目未发布安装包，已改为下载源码', actDownload: '下载', actCompare: '对比', actWatch: '提醒', actWatched: '已提醒',
    selfIntro: '孔爱出品的全球开源项目决策工作台，全站总榜、六语种与内置超快下载器都在里面。',
    selfDetail: '孔爱-AI观测站是孔爱品牌自研的桌面工具，用来发现、筛选、对比全球开源项目。支持全站总榜、多维榜单、六语切换、实时热度与内置超快下载器。',
    selfAi: '【是什么】孔爱品牌自研的全球开源项目决策工作台。【适合谁】开发者、产品经理与开源爱好者。【上手门槛】双击安装即可使用。【风险提示】本软件仅供学习与自用，禁止商用。',

    aboutUs: '关于我们 ⓘ', donate: '打赏支持 ❤️',
    tab_stars: '星标榜', tab_downloads: '下载榜', tab_rising: '飙升榜', tab_new: '新上架',
    tab_week: '周榜', tab_month: '月榜', tab_velocity: '黑马榜',
    statCount: '榜单项目', statTop: '榜首星标', statTime: '数据更新', unitCount: '个',
    allLang: '全部语言', allLicense: '全部许可证', allUpdate: '全部更新时间',
    upd7: '近 7 天更新', upd30: '近 30 天更新', upd90: '近 90 天更新', allTopic: '全部标签',
    filterLangTitle: '按语言筛选', filterLicenseTitle: '按许可证筛选',
    filterUpdateTitle: '按更新时间筛选', filterTopicTitle: '按领域标签筛选',
    hideNoise: '隐藏噪音', hideNoiseTitle: '隐藏被标记为噪音的项目', unmarked: '未标注',
    readLater: '稍后读', readLaterTitle: '只看稍后读', favorites: '收藏', favTitleBtn: '只看我收藏的项目',
    listView: '列表', gridView: '网格', viewTitle: '切换列表/网格视图',
    csvTitle: '导出当前列表为 CSV', jsonTitle: '导出当前列表为 JSON',
    imageTitle: '导出当前列表前 20 名为 PNG 图片', image: '图片',
    exportEmpty: '当前列表为空，无可导出数据',
    csvHead: ['排名', '中文名', '原名', '全名', '简介', '语言', '许可证', '星标', '复刻', '今日新增', '近7日增长', '链接'],
    compare: '对比', notSelected: '未选择', startCompare: '开始对比', clear: '清空',
    keyUpDown: '上下', keyOpen: '打开详情', keyFav: '标注收藏', keySearch: '搜索',
    keyAbout: '关于', keyClose: '关闭',
    favCycle: '点击 ⭐ 循环：值得深入 → 可收藏 → 仅围观',
    loadingMain: '正在获取全球开源榜单…', loadingSub: '首次加载约需十几秒，之后秒开',
    searchResult: '搜索结果', newBoard: '每日新上架',
    searchDesc: '全站匹配 {0} 个项目', newDescSince: '自 {0} 起新建的高星项目，按仓库创建日期统计（真实数据）',
    newDescDefault: '最近 7 天新建的高星项目，按仓库创建日期统计（真实数据）',
    newAggregate: '全站聚合，不区分分类',
    emptySearch: '没有找到匹配的项目，换个关键词试试。',
    emptyReadLater: '稍后读列表为空，先点项目上的 ⭐ 标注「值得深入」或「可收藏」。',
    emptyNew: '新上架数据暂未获取到，点「立即更新」重试。',
    emptyBoard: '该分类暂无数据，或当前筛选条件下没有匹配项目。',
    totalStars: '总星标', todayNew: '今日新增', downloadsHeat: '下载热度', created: '创建于',
    growthWeek: '近 7 日增长', growthMonth: '近 30 日增长', growthRate: '增长率',
    estimated: '估算', ageTag: '{0} 天前新建', sparkTitle: 'Star 趋势',
    watchOn: '关注上榜提醒', watchOff: '取消关注上榜提醒',
    compareAdd: '加入对比', compareRemove: '取消对比',
    detailIntro: '详细介绍', projectData: '项目数据',
    dStars: '星标数', dForks: '复刻数', dDownloads: '下载热度', dToday: '今日新增',
    dWeek: '近 7 日增长', dMonth: '近 30 日增长', d90: '90 天增量',
    dLang: '主要语言', dLicense: '许可证', dIssues: '未决问题', forkRatio: '复刻/星标比',
    multiLang: '多种', dNote: '复刻/星标比偏低通常意味着上手门槛或文档不足；比值越高说明越多人实际使用与二次开发。',
    aiSummary: '中文解读', noHistory: '暂无历史快照，多更新几次即可看到趋势',
    noAi: '暂无中文解读，多更新几次即可生成。', snapshots: '共 {0} 个快照',
    dataQuality: '数据质量提示', topics: '领域标签',
    viewSource: '查看项目源码 ↗', viewReadme: '查看 README ↗', starHistory: 'Star 趋势图 ↗',
    fastDownload: '⚡ 极速下载源码', dlHint: '内置孔爱独立研发的超快下载器内核，直接下载到本地',
    dlStarting: '正在启动极速下载…', dlProgress: '下载中 {0}%', dlDone: '下载完成', dlFailed: '下载失败：{0}',
    dlOpen: '打开下载目录', dlPath: '已保存到：{0}',
    viewHome: '访问官网 ↗', watchedOn: '🔔 已关注上榜', watchOffBtn: '🔕 关注上榜提醒',
    favTitles: ['值得深入', '可收藏', '仅围观', '标注收藏'],
    health: '健康度', healthNone: '暂无数据', healthArchived: '已归档', healthZombie: '僵尸项目',
    healthActive: '活跃', healthNormal: '一般',
    compareTitle: '项目对比', metricCol: '指标',
    community: '社区评价', communityScore: '社区分', commScoreShort: '社区分',
    watchers: '关注者', networkForks: '网络复刻', openIssues: '未决问题',
    weeklyDownloads: '周下载量', alternatives: '替代品', noAlternatives: '暂无替代品数据',
    contributors: '核心贡献者', contributions: '贡献数', noContributors: '暂无贡献者数据',
    devDesc: '全球 Top 20 开发者（按贡献数）', devEmpty: '开发者榜数据暂未获取到，请稍后更新重试。',
    lastUpdateDays: '最近更新 {0} 天前', unknown: '未知',
    devBoardTitle: '开发者榜',
    syncPreparing: '正在准备数据…', syncLoading: '正在加载…', syncUpdating: '正在更新数据…',
    syncFailed: '数据加载失败', syncConnFail: '连接服务失败', syncUpdated: '数据已更新',
    syncJustNow: '刚刚更新', syncMin: '{0} 分钟前更新', syncHour: '{0} 小时前更新', syncDay: '{0} 天前更新',
    syncPartial: '部分实时数据降级', noticePrefix: '提示：',
    noticeSuffix: '。当前展示的是最近一次成功获取的数据，不影响查看。',
    syncStale: '即将自动更新', syncBgWait: '正在后台更新，当前仍可正常查看榜单…',
    syncBgUnavailable: '更新服务暂不可用，已保留上次数据',
    syncBgIncomplete: '后台更新未完成，已保留上次数据',
    syncBgDone: '已更新', syncRefreshFail: '数据已更新，刷新显示失败，请重启软件',
    syncAuto10: '数据已满 10 分钟，后台自动更新中…', syncBgDots: '正在后台更新…',
    numWan: '万', numYi: '亿', introFallback: '开源项目，适合学习与二次开发。',
    noiseArchived: '已归档', noiseCollection: '资源合集', noiseForkRatio: '低复刻比疑似刷星', noiseZombie: '长期未更新', noiseTutorial: '泛教程合集',
    imgExport: '导出', imgTotal: '共', imgItems: '项（展示前 {0}）',
    tokenLead: '填写 GitHub 个人访问令牌后，可大幅提高数据更新频率与下载量统计准确度。不填也能正常使用。',
    tokenLabel: '个人访问令牌', tokenSave: '保存', tokenClear: '清除',
    tokenSetTip: '当前已设置令牌（留空保存表示保留原值）',
    tokenEmptyTip: '请输入令牌，或用「清除」移除已有令牌',
    tokenSavedTip: '已保存，正在用新令牌更新数据…', tokenSaveFail: '保存失败', tokenClearedTip: '已清除令牌',
    apiQuota: 'API 剩余额度：{0}', rateLimitInfo: '限流：{0}/{1}，重置于 {2}',
    webhooks: 'Webhook 推送', webhookLead: '配置后，项目上榜等事件将推送到对应群机器人。',
    feishu: '飞书', dingtalk: '钉钉', slack: 'Slack',
    webhookPlaceholder: '输入 Webhook URL（留空表示不启用）', webhookSave: '保存推送配置',
    webhookSaved: '推送配置已保存', webhookSaveFail: '推送配置保存失败',
    webhookEnabled: '已配置', webhookDisabled: '未配置',
    notifOnboard: '🔔 你关注的「{0}」今日上榜了！',
    aboutTitle: '关于我们', aboutSlogan: '以诗礼传家，用技术连接世界',
    cardCompany: '孔氏公司', companyName: '徐州孔氏品牌发展有限公司',
    companyDesc: '孔氏以「盘活同城闲置资源」为使命，用一套统一中台承载十五大垂直平台——从找人、找服务，到租设备、租场地、租车、办宴会、学技能、存物品、做数字站点，再到本地流量推广、AI智能工具、社区酒馆。各平台独立运营，又共享同一套底层技术能力。',
    companyTag1: '诚信立身', companyTag2: '诗礼传家', companyTag3: '善待乡里', companyTag4: '垂直深耕',
    cardBrand: '孔爱品牌', brandDesc: '孔爱是「孔氏」旗下专注研发 AI 工具与常用工具的品牌，也是孔氏生态中的软件产品线。把大模型、账号、电视、网盘这些每天要用的东西，做成装在你自己设备上、双击就打开的软件——目前十款已上线。',
    brandF1: '装在本机', brandF2: '一次买断', brandF3: '数据本地', productTags: '产品矩阵（10 款）',
    prod1: 'ADB电视助手',
    prod2: 'IDE账号助手',
    prod3: '截图助手',
    prod4: '百度网盘助理',
    prod5: '孔爱-看透',
    prod6: '孔爱-温柔',
    prod7: 'GEO品牌推广',
    prod8: 'SRC白帽工作台',
    prod9: '超级下载器',
    prod10: '投屏超级助手',
    cardContact: '联系方式', phoneWechat: '电话微信同号', serviceHours: '服务时间', email: '邮箱',
    onlineCS: '在线客服', feedback: '问题反馈',
    cardOfficial: '官方网站', kongshiSite: '孔氏总站 · https://kongshi.asia', kongaiSite: '孔爱官网 · https://kongai.kongshi.vip', githubRepo: 'GitHub 仓库 · github.com/kongshipinpai/kongai-trending',
    kongshiSiteName: '孔氏总站', kongaiSiteName: '孔爱官网', githubRepoName: 'GitHub 仓库',
    licenseTitle: '使用授权声明',
    licenseBody: '本软件仅供学习与自用，禁止商用。如需借鉴或二次开发，须鸣谢孔爱品牌，并在显著位置标注官网 kongai.kongshi.vip 且保留可点击跳转。',
    licenseLink: '访问孔爱官网 kongai.kongshi.vip ↗',
    cardFollow: '关注与联系', gzh: '公众号', kefu: '客服', gzhTip: '扫码关注公众号', kefuTip: '扫码添加客服',
    donateTitle: '支持我们',
    donateLead: '本软件完全免费，如果对你有帮助，可以请我们喝杯咖啡',
    wechatPay: '微信支付', alipay: '支付宝', scanTip: '打开对应 App 扫码',
  },
  en: {
    appName: 'AI Find', tagline: 'Real-time global open source rankings',
    searchPlaceholder: 'Search name, intro, tags…', clearSearch: 'Clear search',
    langLabel: 'Interface language', themeDark: 'Switch to dark mode', themeLight: 'Switch to light mode',
    refreshNow: 'Update now', refreshTitle: 'Refresh data now',
    categories: 'Categories', allBoard: 'All Projects', allBoardDesc: 'Merged across all categories, ranked site-wide',
    dailyNew: 'New Today', dailyNewDesc: 'High-star repos created in the last 7 days',
    newDescCount: 'Last 7 days · {0} new projects',
    developerBoard: 'Developer Ranking', realtime: 'Live Heat', realtimeTitle: 'Real stars in the last hour (GitHub Archive events)', trending: 'Trending today', starEvents: 'stars', noRealtime: 'Live data is loading in the background, retry shortly',
    tokenSetting: '⚙ Settings', tokenNote: 'Add a token for faster updates',
    downloadPath: 'Download folder', downloadPathLead: 'Source zips are saved here; leave empty for the default Downloads/KongAI folder.',
    downloadPathPh: 'e.g. D:/Downloads/KongAI', pickFolder: 'Choose folder', savePath: 'Save folder',
    pathSaved: 'Download folder saved', pathSaveFail: 'Save failed', pathPicked: 'Folder selected', pathPickFail: 'Could not open folder picker, type the path manually',
    dlPause: 'Pause', dlResume: 'Resume', dlDelete: 'Delete', dlPaused: 'Paused', dlDeleted: 'Deleted',
    dlQuickDone: 'Downloaded', dlQuickFail: 'Download failed: {0}',
    loadMore: 'Load more ({0} left)', selfLabel: 'This app', sortByTime: 'Newest', sortByStars: 'By stars', starOnGithub: '⭐ Star on GitHub', dlReleaseDownloading: 'Downloading release package', dlSourceFallback: 'No release package — downloading source instead', actDownload: 'Download', actCompare: 'Compare', actWatch: 'Notify', actWatched: 'Notifying',
    selfIntro: 'AI Find — an open-source project decision workbench by KongAI.',
    selfDetail: 'AI Find is a desktop tool by KongAI for discovering, filtering and comparing open-source projects, with global rankings, six languages, live heat and a built-in ultra-fast downloader.',
    selfAi: '【What it is】AI Find desktop workbench.【Best for】Developers and open-source fans.【Learning curve】Install and run.【Risk notes】For learning and personal use only; commercial use prohibited.',

    aboutUs: 'About Us ⓘ', donate: 'Support Us ❤️',
    tab_stars: 'Stars', tab_downloads: 'Downloads', tab_rising: 'Trending', tab_new: 'New',
    tab_week: 'Weekly', tab_month: 'Monthly', tab_velocity: 'Rising Stars',
    statCount: 'Projects', statTop: 'Top Stars', statTime: 'Last Update', unitCount: '',
    allLang: 'All languages', allLicense: 'All licenses', allUpdate: 'Any update time',
    upd7: 'Updated in 7 days', upd30: 'Updated in 30 days', upd90: 'Updated in 90 days', allTopic: 'All tags',
    filterLangTitle: 'Filter by language', filterLicenseTitle: 'Filter by license',
    filterUpdateTitle: 'Filter by update time', filterTopicTitle: 'Filter by topic',
    hideNoise: 'Hide noise', hideNoiseTitle: 'Hide projects flagged as noise', unmarked: 'Unmarked',
    readLater: 'Read Later', readLaterTitle: 'Only read-later items', favorites: 'Favorites', favTitleBtn: 'Only my favorites',
    listView: 'List', gridView: 'Grid', viewTitle: 'Toggle list / grid view',
    csvTitle: 'Export current list as CSV', jsonTitle: 'Export current list as JSON',
    imageTitle: 'Export top 20 as PNG image', image: 'Image',
    exportEmpty: 'The list is empty — nothing to export.',
    csvHead: ['Rank', 'CN Name', 'Name', 'Full Name', 'Intro', 'Language', 'License', 'Stars', 'Forks', 'Today', '7-day', 'Link'],
    compare: 'Compare', notSelected: 'Not selected', startCompare: 'Compare', clear: 'Clear',
    keyUpDown: 'navigate', keyOpen: 'Open details', keyFav: 'Bookmark', keySearch: 'Search',
    keyAbout: 'About', keyClose: 'Close',
    favCycle: 'Click ⭐ to cycle: Deep Dive → Bookmark → Just Watching',
    loadingMain: 'Fetching global open source rankings…', loadingSub: 'First load takes a few seconds, then it is instant',
    searchResult: 'Search results', newBoard: 'New Today',
    searchDesc: '{0} projects matched site-wide', newDescSince: 'High-star repos created since {0}, by creation date (real data)',
    newDescDefault: 'High-star repos created in the last 7 days, by creation date (real data)',
    newAggregate: 'Site-wide aggregate, not split by category',
    emptySearch: 'No matches. Try another keyword.',
    emptyReadLater: 'Read Later is empty — click ⭐ on a project to mark Deep Dive or Bookmark.',
    emptyNew: 'New arrivals unavailable. Click "Update now" to retry.',
    emptyBoard: 'No data in this category, or no items match the current filters.',
    totalStars: 'Total Stars', todayNew: 'Today', downloadsHeat: 'Downloads', created: 'Created',
    growthWeek: '7-day growth', growthMonth: '30-day growth', growthRate: 'Growth rate',
    estimated: 'est.', ageTag: 'Created {0} days ago', sparkTitle: 'Star trend',
    watchOn: 'Watch ranking', watchOff: 'Stop watching',
    compareAdd: 'Add to compare', compareRemove: 'Remove from compare',
    detailIntro: 'Details', projectData: 'Project Data',
    dStars: 'Stars', dForks: 'Forks', dDownloads: 'Downloads', dToday: 'Today',
    dWeek: '7-day growth', dMonth: '30-day growth', d90: '90-day delta',
    dLang: 'Language', dLicense: 'License', dIssues: 'Open issues', forkRatio: 'Fork/Star ratio',
    multiLang: 'Multiple', dNote: 'A low fork/star ratio usually means a steep learning curve or weak docs; higher means more real usage and second development.',
    aiSummary: 'AI Insights', noHistory: 'No history snapshots yet — update a few times to see the trend.',
    noAi: 'No AI insights yet — update a few times to generate.', snapshots: '{0} snapshots total',
    dataQuality: 'Data quality notes', topics: 'Topics',
    viewSource: 'View source ↗', viewReadme: 'View README ↗', starHistory: 'Star history ↗',
    fastDownload: '⚡ Fast download source', dlHint: 'Built-in KongAI ultra-fast downloader kernel, saves locally',
    dlStarting: 'Starting fast download…', dlProgress: 'Downloading {0}%', dlDone: 'Download complete', dlFailed: 'Download failed: {0}',
    dlOpen: 'Open download folder', dlPath: 'Saved to: {0}',
    viewHome: 'Website ↗', watchedOn: '🔔 Watching ranking', watchOffBtn: '🔕 Watch ranking',
    favTitles: ['Deep Dive', 'Bookmark', 'Just Watching', 'Mark favorite'],
    health: 'Health', healthNone: 'No data', healthArchived: 'Archived', healthZombie: 'Zombie',
    healthActive: 'Active', healthNormal: 'Normal',
    compareTitle: 'Project Comparison', metricCol: 'Metric',
    community: 'Community', communityScore: 'Community score', commScoreShort: 'Score',
    watchers: 'Watchers', networkForks: 'Network forks', openIssues: 'Open issues',
    weeklyDownloads: 'Weekly downloads', alternatives: 'Alternatives', noAlternatives: 'No alternatives data',
    contributors: 'Key Contributors', contributions: 'Contributions', noContributors: 'No contributor data',
    devDesc: 'Global Top 20 developers by contributions', devEmpty: 'Developer ranking unavailable — update and retry.',
    lastUpdateDays: 'Updated {0} days ago', unknown: 'Unknown',
    devBoardTitle: 'Developer Ranking',
    syncPreparing: 'Preparing data…', syncLoading: 'Loading…', syncUpdating: 'Updating…',
    syncFailed: 'Failed to load', syncConnFail: 'Connection failed', syncUpdated: 'Updated',
    syncJustNow: 'Just now', syncMin: '{0} min ago', syncHour: '{0} h ago', syncDay: '{0} d ago',
    syncPartial: 'Some live data degraded', noticePrefix: 'Note: ',
    noticeSuffix: '. Showing the last successful data; browsing is unaffected.',
    syncStale: 'Auto-refresh soon', syncBgWait: 'Updating in background — you can still browse…',
    syncBgUnavailable: 'Update service unavailable, kept previous data',
    syncBgIncomplete: 'Background update incomplete, kept previous data',
    syncBgDone: 'Updated', syncRefreshFail: 'Data updated but refresh failed — restart the app',
    syncAuto10: 'Data is 10 min old, auto-updating…', syncBgDots: 'Updating in background…',
    numWan: 'K', numYi: 'M', introFallback: 'Open-source project, good for learning and reuse.',
    noiseArchived: 'Archived', noiseCollection: 'Resource list', noiseForkRatio: 'Low fork ratio (possible star inflation)', noiseZombie: 'Stale', noiseTutorial: 'Generic tutorial list',
    imgExport: 'Exported', imgTotal: 'Total', imgItems: 'items (showing top {0})',
    tokenLead: 'Add a GitHub personal access token to greatly improve update frequency and download accuracy. It also works without one.',
    tokenLabel: 'Personal access token', tokenSave: 'Save', tokenClear: 'Clear',
    tokenSetTip: 'Token is set (leave blank to keep it)',
    tokenEmptyTip: 'Enter a token, or use Clear to remove it',
    tokenSavedTip: 'Saved — updating data with the new token…', tokenSaveFail: 'Save failed', tokenClearedTip: 'Token cleared',
    apiQuota: 'API remaining: {0}', rateLimitInfo: 'Rate limit: {0}/{1}, resets {2}',
    webhooks: 'Webhook Push', webhookLead: 'Once set, events such as new rankings are pushed to the group bots.',
    feishu: 'Feishu', dingtalk: 'DingTalk', slack: 'Slack',
    webhookPlaceholder: 'Enter Webhook URL (blank to disable)', webhookSave: 'Save webhook settings',
    webhookSaved: 'Webhook settings saved', webhookSaveFail: 'Failed to save webhook settings',
    webhookEnabled: 'Configured', webhookDisabled: 'Not configured',
    notifOnboard: '🔔 {0} you follow is on the ranking today!',
    aboutTitle: 'About Us', aboutSlogan: 'Poetry and rites at home, technology connecting the world',
    cardCompany: 'Kongshi Company', companyName: 'Xuzhou Kongshi Brand Development Co., Ltd.',
    companyDesc: 'Kongshi unlocks idle local resources. One unified platform powers fifteen vertical services - from finding people and services to renting equipment, venues and cars, hosting banquets, learning skills and building websites, plus local ads, AI tools and community bars. Each platform runs independently while sharing the same core technology.',
    companyTag1: 'Integrity', companyTag2: 'Poetry & Rites', companyTag3: 'Kind to Neighbors', companyTag4: 'Deep Vertical Focus',
    cardBrand: 'KongAI Brand', brandDesc: 'KongAI is Kongshi software brand focused on AI tools and everyday utilities, part of the Kongshi ecosystem. We turn models, accounts, TV and cloud drive into apps that run on your own device - double-click and go. Ten products are live.',
    brandF1: 'Runs locally', brandF2: 'One-time purchase', brandF3: 'Data stays local', productTags: 'Product lineup (10)',
    prod1: 'ADB TV Assistant',
    prod2: 'IDE Account Assistant',
    prod3: 'Screenshot Assistant',
    prod4: 'Baidu Netdisk Assistant',
    prod5: 'KanTou Insight',
    prod6: 'KongAI Gentle',
    prod7: 'GEO Marketing',
    prod8: 'SRC Whitehat Workbench',
    prod9: 'Super Downloader',
    prod10: 'Screen Cast Pro',
    cardContact: 'Contact', phoneWechat: 'Phone / WeChat', serviceHours: 'Service hours', email: 'Email',
    onlineCS: 'Live support', feedback: 'Feedback',
    cardOfficial: 'Official Sites', kongshiSite: 'Kongshi main site · https://kongshi.asia', kongaiSite: 'KongAI official · https://kongai.kongshi.vip', githubRepo: 'GitHub repo · github.com/kongshipinpai/kongai-trending',
    kongshiSiteName: 'Kongshi Main', kongaiSiteName: 'KongAI Official', githubRepoName: 'GitHub Repo',
    licenseTitle: 'License & Usage',
    licenseBody: 'For learning and personal use only. Commercial use is prohibited. If you reuse or build upon this project, you must credit KongAI and display a clickable link to kongai.kongshi.vip in a prominent place.',
    licenseLink: 'Visit kongai.kongshi.vip ↗',
    cardFollow: 'Follow & Contact', gzh: 'Official Account', kefu: 'Support', gzhTip: 'Scan to follow', kefuTip: 'Scan to add support',
    donateTitle: 'Support Us', donateLead: 'This software is completely free. If it helps you, you can buy us a coffee.',
    wechatPay: 'WeChat Pay', alipay: 'Alipay', scanTip: 'Scan with the corresponding app',
  },
  ko: {
    appName: '콩애 AI 관측소', tagline: '전 세계 오픈소스 프로젝트 실시간 순위',
    searchPlaceholder: '프로젝트명·소개·태그 검색…', clearSearch: '검색 지우기',
    langLabel: '인터페이스 언어', themeDark: '다크 모드로 전환', themeLight: '라이트 모드로 전환',
    refreshNow: '지금 업데이트', refreshTitle: '데이터 지금 새로고침',
    categories: '프로젝트 분류', allBoard: '전체 순위', allBoardDesc: '모든 분류를 합쳐 중복 제거한 전체 랭킹',
    dailyNew: '오늘의 신규', dailyNewDesc: '최근 7일 내 생성된 고스타 프로젝트',
    newDescCount: '최근 7일 · 신규 {0}개',
    developerBoard: '개발자 순위', realtime: '실시간 열도', realtimeTitle: '최근 1시간 실제 스타 증가 (GitHub Archive 이벤트)', trending: '오늘의 트렌딩', starEvents: '회 스타', noRealtime: '실시간 데이터를 백그라운드에서 가져오는 중입니다',
    tokenSetting: '⚙ 설정', tokenNote: '토큰을 입력하면 업데이트가 빨라집니다',
    downloadPath: '다운로드 저장 경로', downloadPathLead: '소스 zip을 이 폴더에 저장합니다. 비워 두면 기본 다운로드/孔爱观测站下载 폴더를 사용합니다.',
    downloadPathPh: '예: D:/Downloads/KongAI', pickFolder: '폴더 선택', savePath: '경로 저장',
    pathSaved: '저장 경로가 업데이트됨', pathSaveFail: '저장 실패', pathPicked: '폴더 선택됨', pathPickFail: '폴더 선택 창을 열 수 없습니다. 경로를 직접 입력하세요',
    dlPause: '일시정지', dlResume: '계속', dlDelete: '삭제', dlPaused: '일시정지됨', dlDeleted: '삭제됨',
    dlQuickDone: '다운로드 완료', dlQuickFail: '다운로드 실패: {0}',
    loadMore: '더 불러오기 ({0}개 남음)', selfLabel: '이 앱', sortByTime: '최신순', sortByStars: '스타순', starOnGithub: '⭐ GitHub에서 Star', dlReleaseDownloading: '설치 패키지 다운로드 중', dlSourceFallback: '릴리스 패키지가 없어 소스를 다운로드합니다', actDownload: '다운로드', actCompare: '비교', actWatch: '알림', actWatched: '알림 켜짐',
    selfIntro: 'KongAI가 만든 글로벌 오픈소스 프로젝트 의사결정 워크벤치입니다.',
    selfDetail: 'KongAI 관측소는 글로벌 오픈소스 프로젝트를 발견·필터·비교하는 데스크톱 도구입니다. 전역 순위, 6개 언어, 실시간 열도, 내장 초고속 다운로더를 지원합니다.',
    selfAi: '【무엇】KongAI 오픈소스 프로젝트 워크벤치.【누구에게】개발자와 오픈소스 팬.【난이도】설치 후 실행.【위험】학습 및 개인 사용 전용, 상업적 사용 금지.',

    aboutUs: '소개 ⓘ', donate: '후원하기 ❤️',
    tab_stars: '스타', tab_downloads: '다운로드', tab_rising: '급상승', tab_new: '신규',
    tab_week: '주간', tab_month: '월간', tab_velocity: '다크호스',
    statCount: '프로젝트', statTop: '1위 스타', statTime: '최근 업데이트', unitCount: '개',
    allLang: '모든 언어', allLicense: '모든 라이선스', allUpdate: '전체 업데이트',
    upd7: '최근 7일', upd30: '최근 30일', upd90: '최근 90일', allTopic: '모든 태그',
    filterLangTitle: '언어로 필터', filterLicenseTitle: '라이선스로 필터',
    filterUpdateTitle: '업데이트일로 필터', filterTopicTitle: '태그로 필터',
    hideNoise: '노이즈 숨기기', hideNoiseTitle: '노이즈로 표시된 프로젝트 숨기기', unmarked: '미표기',
    readLater: '나중에 읽기', readLaterTitle: '나중에 읽기만 보기', favorites: '즐겨찾기', favTitleBtn: '내 즐겨찾기만 보기',
    listView: '목록', gridView: '그리드', viewTitle: '목록/그리드 전환',
    csvTitle: '현재 목록을 CSV로 내보내기', jsonTitle: '현재 목록을 JSON으로 내보내기',
    imageTitle: '상위 20개를 PNG로 내보내기', image: '이미지',
    exportEmpty: '내보낼 데이터가 없습니다.',
    csvHead: ['순위', '한글명', '원명', '전체명', '소개', '언어', '라이선스', '스타', '포크', '오늘 증가', '7일 증가', '링크'],
    compare: '비교', notSelected: '미선택', startCompare: '비교 시작', clear: '초기화',
    keyUpDown: '이동', keyOpen: '상세 열기', keyFav: '즐겨찾기', keySearch: '검색',
    keyAbout: '소개', keyClose: '닫기',
    favCycle: '⭐ 클릭 순환: 심층 탐색 → 저장 → 구경만 하기',
    loadingMain: '글로벌 오픈소스 순위를 가져오는 중…', loadingSub: '첫 로딩은 몇 초 걸리고, 이후에는 빠르게 열립니다',
    searchResult: '검색 결과', newBoard: '오늘의 신규',
    searchDesc: '전체에서 {0}개 프로젝트 일치', newDescSince: '{0} 이후 생성된 고스타 프로젝트 (실제 데이터)',
    newDescDefault: '최근 7일 내 생성된 고스타 프로젝트 (실제 데이터)',
    newAggregate: '전체 사이트 집계 · 분류 구분 없음',
    emptySearch: '일치하는 프로젝트가 없습니다. 다른 검색어를 입력하세요.',
    emptyReadLater: '나중에 읽기 목록이 비어 있습니다. ⭐를 눌러 심층 탐색 또는 저장을 표시하세요.',
    emptyNew: '신규 데이터를 가져오지 못했습니다. "지금 업데이트"를 눌러 다시 시도하세요.',
    emptyBoard: '이 분류에 데이터가 없거나 현재 필터와 일치하는 항목이 없습니다.',
    totalStars: '총 스타', todayNew: '오늘 증가', downloadsHeat: '다운로드', created: '생성일',
    growthWeek: '최근 7일 증가', growthMonth: '최근 30일 증가', growthRate: '증가율',
    estimated: '추정', ageTag: '{0}일 전 생성', sparkTitle: 'Star 추이',
    watchOn: '순위 알림 받기', watchOff: '알림 해제',
    compareAdd: '비교에 추가', compareRemove: '비교 해제',
    detailIntro: '상세 소개', projectData: '프로젝트 데이터',
    dStars: '스타 수', dForks: '포크 수', dDownloads: '다운로드', dToday: '오늘 증가',
    dWeek: '최근 7일 증가', dMonth: '최근 30일 증가', d90: '90일 증가',
    dLang: '주요 언어', dLicense: '라이선스', dIssues: '미해결 이슈', forkRatio: '포크/스타 비율',
    multiLang: '혼합', dNote: '포크/스타 비율이 낮으면 진입 장벽이나 문서 부족을 의미합니다. 높을수록 실제 사용과 2차 개발이 활발합니다.',
    aiSummary: 'AI 해설', noHistory: '기록이 없습니다. 몇 번 업데이트하면 추이가 표시됩니다.',
    noAi: 'AI 해설이 없습니다. 몇 번 업데이트하면 생성됩니다.', snapshots: '총 {0}개 스냅샷',
    dataQuality: '데이터 품질 알림', topics: '분야 태그',
    viewSource: '소스 보기 ↗', viewReadme: 'README 보기 ↗', starHistory: 'Star 기록 ↗',
    fastDownload: '⚡ 소스 빠른 다운로드', dlHint: '내장 KongAI 초고속 다운로더 커널, 로컬에 저장',
    dlStarting: '빠른 다운로드 시작 중…', dlProgress: '다운로드 중 {0}%', dlDone: '다운로드 완료', dlFailed: '다운로드 실패: {0}',
    dlOpen: '다운로드 폴더 열기', dlPath: '저장 위치: {0}',
    viewHome: '공식 사이트 ↗', watchedOn: '🔔 알림 수신 중', watchOffBtn: '🔕 순위 알림 받기',
    favTitles: ['심층 탐색', '저장', '구경만', '즐겨찾기 표시'],
    health: '건강도', healthNone: '데이터 없음', healthArchived: '보관됨', healthZombie: '좀비 프로젝트',
    healthActive: '활성', healthNormal: '보통',
    compareTitle: '프로젝트 비교', metricCol: '지표',
    community: '커뮤니티', communityScore: '커뮤니티 점수', commScoreShort: '점수',
    watchers: '워처', networkForks: '네트워크 포크', openIssues: '미해결 이슈',
    weeklyDownloads: '주간 다운로드', alternatives: '대안', noAlternatives: '대안 데이터 없음',
    contributors: '주요 기여자', contributions: '기여 수', noContributors: '기여자 데이터 없음',
    devDesc: '기여 수 기준 글로벌 Top 20 개발자', devEmpty: '개발자 순위 데이터가 없습니다. 업데이트 후 다시 시도하세요.',
    lastUpdateDays: '최근 업데이트 {0}일 전', unknown: '알 수 없음',
    devBoardTitle: '개발자 순위',
    syncPreparing: '데이터 준비 중…', syncLoading: '불러오는 중…', syncUpdating: '업데이트 중…',
    syncFailed: '불러오기 실패', syncConnFail: '연결 실패', syncUpdated: '업데이트됨',
    syncJustNow: '방금 업데이트', syncMin: '{0}분 전', syncHour: '{0}시간 전', syncDay: '{0}일 전',
    syncPartial: '일부 실시간 데이터 축소', noticePrefix: '알림: ',
    noticeSuffix: '. 최근 성공 데이터를 표시 중이며 열람에는 문제가 없습니다.',
    syncStale: '곧 자동 업데이트', syncBgWait: '백그라운드 업데이트 중 — 계속 열람할 수 있습니다…',
    syncBgUnavailable: '업데이트 서비스를 사용할 수 없어 이전 데이터를 유지합니다',
    syncBgIncomplete: '백그라운드 업데이트가 완료되지 않아 이전 데이터를 유지합니다',
    syncBgDone: '업데이트됨', syncRefreshFail: '데이터는 업데이트됐으나 표시 갱신 실패 — 앱을 재시작하세요',
    syncAuto10: '데이터가 10분 경과, 자동 업데이트 중…', syncBgDots: '백그라운드 업데이트 중…',
    numWan: '만', numYi: '억', introFallback: '학습과 재사용에 적합한 오픈소스 프로젝트입니다.',
    noiseArchived: '보관됨', noiseCollection: '자료 모음', noiseForkRatio: '포크 비율 낮음(별 조작 의심)', noiseZombie: '장기 미업데이트', noiseTutorial: '일반 튜토리얼 모음',
    imgExport: '내보냄', imgTotal: '총', imgItems: '개(상위 {0}개 표시)',
    tokenLead: 'GitHub 개인 액세스 토큰을 입력하면 업데이트 빈도와 다운로드 정확도가 크게 향상됩니다. 미입력도 정상 사용 가능합니다.',
    tokenLabel: '개인 액세스 토큰', tokenSave: '저장', tokenClear: '초기화',
    tokenSetTip: '토큰이 설정됨 (비워 두면 기존 값 유지)',
    tokenEmptyTip: '토큰을 입력하거나 "초기화"로 제거하세요',
    tokenSavedTip: '저장됨 — 새 토큰으로 업데이트 중…', tokenSaveFail: '저장 실패', tokenClearedTip: '토큰 제거됨',
    apiQuota: 'API 남은 할당량: {0}', rateLimitInfo: '요청 제한: {0}/{1}, 초기화 {2}',
    webhooks: 'Webhook 푸시', webhookLead: '설정하면 순위 진입 등의 이벤트가 그룹 봇으로 전송됩니다.',
    feishu: '페이슈', dingtalk: '딩톡', slack: '슬랙',
    webhookPlaceholder: 'Webhook URL 입력 (비우면 비활성)', webhookSave: '푸시 설정 저장',
    webhookSaved: '푸시 설정이 저장됨', webhookSaveFail: '푸시 설정 저장 실패',
    webhookEnabled: '설정됨', webhookDisabled: '미설정',
    notifOnboard: '🔔 관심 있는 {0}이(가) 오늘 순위에 올랐습니다!',
    aboutTitle: '소개', aboutSlogan: '시와 예절로 집을 세우고, 기술로 세상을 연결합니다',
    cardCompany: '공씨 회사', companyName: '쉬저우 공씨 브랜드 발전 유한회사',
    companyDesc: '공씨는 지역 유휴 자원 활성화를 사명으로 삼아, 하나의 통합 중대 위에 15개 수직 플랫폼을 운영합니다. 인력·서비스 찾기부터 장비·장소·차량 대여, 연회, 기술 교육, 물품 보관, 디지털 사이트 제작, 지역 광고, AI 도구, 커뮤니티 바까지. 각 플랫폼은 독립 운영하면서 동일한 기반 기술을 공유합니다.',
    companyTag1: '성실', companyTag2: '시예전가', companyTag3: '이웃을善待', companyTag4: '수직 심화',
    cardBrand: '콩애 브랜드', brandDesc: '콩애는 AI 도구와 생활 속 유틸리티를 개발하는 공씨 산하 소프트웨어 브랜드이며, 공씨 생태계의 소프트웨어 라인입니다.大模型, 계정, TV, 클라우드 드라이브를 내 기기에 설치해 더블클릭으로 실행되는 소프트웨어로 만들었습니다. 현재 10종이 출시되었습니다.',
    brandF1: '로컬 설치', brandF2: '일회 구매', brandF3: '데이터 로컬 보관', productTags: '제품 라인업 (10)',
    prod1: 'ADB TV 비서',
    prod2: 'IDE 계정 비서',
    prod3: '스크린샷 비서',
    prod4: '바이두 네트디스크 비서',
    prod5: '칸터우 인사이트',
    prod6: '콩애 젠틀',
    prod7: 'GEO 마케팅',
    prod8: 'SRC 화이트햇 워크벤치',
    prod9: '슈퍼 다운로더',
    prod10: '화면 캐스팅 프로',
    cardContact: '연락처', phoneWechat: '전화·위챗 동일', serviceHours: '운영 시간', email: '이메일',
    onlineCS: '온라인 고객센터', feedback: '의견 feedback',
    cardOfficial: '공식 사이트', kongshiSite: '콩씨 본사 · https://kongshi.asia', kongaiSite: '콩애 공식 · https://kongai.kongshi.vip', githubRepo: 'GitHub 저장소 · github.com/kongshipinpai/kongai-trending',
    kongshiSiteName: '콩씨 본사', kongaiSiteName: '콩애 공식', githubRepoName: 'GitHub 저장소',
    licenseTitle: '사용 라이선스',
    licenseBody: '학습 및 개인 사용만 허용되며 상업적 사용은 금지됩니다. 재사용 또는 2차 개발 시 콩애 브랜드를 명시하고 눈에 띄는 곳에 kongai.kongshi.vip 클릭 가능한 링크를 남겨야 합니다.',
    licenseLink: 'kongai.kongshi.vip 방문 ↗',
    cardFollow: '팔로우 & 연락', gzh: '공식 계정', kefu: '고객센터', gzhTip: '스캔하여 팔로우', kefuTip: '스캔하여 고객센터 추가',
    donateTitle: '후원하기', donateLead: '이 소프트웨어는 완전 무료입니다. 도움이 되었다면 커피 한 잔을 사주세요.',
    wechatPay: '위챗페이', alipay: '알리페이', scanTip: '해당 앱으로 스캔하세요',
  },
  ja: {
    appName: '孔愛AI観測所', tagline: '世界中のオープンソースプロジェクトのリアルタイムランキング',
    searchPlaceholder: '名前・概要・タグを検索…', clearSearch: '検索をクリア',
    langLabel: '表示言語', themeDark: 'ダークモードに切り替え', themeLight: 'ライトモードに切り替え',
    refreshNow: '今すぐ更新', refreshTitle: 'データを今すぐ更新',
    categories: 'プロジェクト分類', allBoard: '全体ランキング', allBoardDesc: '全分類を統合し重複を除いた全体順位',
    dailyNew: '本日の新着', dailyNewDesc: '直近7日間に作成された高スター案件',
    newDescCount: '直近7日間 · 新着{0}件',
    developerBoard: '開発者ランキング', realtime: 'リアルタイム熱度', realtimeTitle: '直近1時間の実際のスター増加 (GitHub Archive イベント)', trending: '今日のトレンド', starEvents: 'スター', noRealtime: 'リアルタイムデータをバックグラウンドで取得中です',
    tokenSetting: '⚙ 設定', tokenNote: 'トークン入力で更新頻度が上がります',
    downloadPath: 'ダウンロード保存先', downloadPathLead: 'ソース zip はこのフォルダに保存されます。空欄なら既定の「ダウンロード/孔爱观测站下载」を使用します。',
    downloadPathPh: '例: D:/Downloads/KongAI', pickFolder: 'フォルダを選択', savePath: '保存先を保存',
    pathSaved: '保存先を更新しました', pathSaveFail: '保存失敗', pathPicked: 'フォルダを選択しました', pathPickFail: 'フォルダ選択画面を開けません。パスを手動で入力してください',
    dlPause: '一時停止', dlResume: '再開', dlDelete: '削除', dlPaused: '一時停止中', dlDeleted: '削除しました',
    dlQuickDone: 'ダウンロード完了', dlQuickFail: 'ダウンロード失敗: {0}',
    loadMore: 'さらに読み込む（残り {0} 件）', selfLabel: '本ソフト', sortByTime: '新着順', sortByStars: 'スター順', starOnGithub: '⭐ GitHub で Star', dlReleaseDownloading: 'インストーラーをダウンロード中', dlSourceFallback: 'リリース版がないためソースをダウンロードします', actDownload: 'ダウンロード', actCompare: '比較', actWatch: '通知', actWatched: '通知中',
    selfIntro: 'KongAI が開発したグローバル OSS プロジェクト意思決定ワークベンチです。',
    selfDetail: 'KongAI 観測所は、世界のオープンソースプロジェクトを発見・絞り込み・比較するデスクトップツールです。全站総合ランキング、6言語、リアルタイム熱度、内蔵超高速ダウンローダーを備えています。',
    selfAi: '【是什么】KongAI の OSS プロジェクトワークベンチ。【适合谁】開発者と OSS ファン。【上手门槛】インストールして実行。【风险提示】学習・個人利用のみ、商用禁止。',

    aboutUs: '私たちについて ⓘ', donate: '応援する ❤️',
    tab_stars: 'スター', tab_downloads: 'ダウンロード', tab_rising: '急上昇', tab_new: '新着',
    tab_week: '週間', tab_month: '月間', tab_velocity: 'ダークホース',
    statCount: 'プロジェクト', statTop: 'トップスター', statTime: '最終更新', unitCount: '件',
    allLang: 'すべての言語', allLicense: 'すべてのライセンス', allUpdate: 'すべての更新',
    upd7: '直近7日', upd30: '直近30日', upd90: '直近90日', allTopic: 'すべてのタグ',
    filterLangTitle: '言語で絞り込み', filterLicenseTitle: 'ライセンスで絞り込み',
    filterUpdateTitle: '更新日で絞り込み', filterTopicTitle: 'タグで絞り込み',
    hideNoise: 'ノイズを非表示', hideNoiseTitle: 'ノイズ扱いのプロジェクトを非表示', unmarked: '未設定',
    readLater: 'あとで読む', readLaterTitle: 'あとで読むのみ表示', favorites: 'お気に入り', favTitleBtn: 'お気に入りのみ表示',
    listView: 'リスト', gridView: 'グリッド', viewTitle: 'リスト/グリッド切替',
    csvTitle: '現在のリストをCSVで書き出し', jsonTitle: '現在のリストをJSONで書き出し',
    imageTitle: '上位20件をPNGで書き出し', image: '画像',
    exportEmpty: '書き出すデータがありません。',
    csvHead: ['順位', '中文名', '原名', 'フル名', '概要', '言語', 'ライセンス', 'スター', 'フォーク', '本日増加', '7日増加', 'リンク'],
    compare: '比較', notSelected: '未選択', startCompare: '比較する', clear: 'クリア',
    keyUpDown: '移動', keyOpen: '詳細を開く', keyFav: 'お気に入り', keySearch: '検索',
    keyAbout: '概要', keyClose: '閉じる',
    favCycle: '⭐クリックで循環: 詳細を読む → 保存 → 傍観',
    loadingMain: 'グローバルランキングを取得中…', loadingSub: '初回は数秒かかりますが、以降はすぐ開きます',
    searchResult: '検索結果', newBoard: '本日の新着',
    searchDesc: '全サイトで{0}件一致', newDescSince: '{0}以降に作成された高スター案件（実データ）',
    newDescDefault: '直近7日間に作成された高スター案件（実データ）',
    newAggregate: '全サイト集計 · カテゴリ別ではありません',
    emptySearch: '一致するプロジェクトがありません。別のキーワードをお試しください。',
    emptyReadLater: 'あとで読むは空です。⭐を押して「詳細を読む」または「保存」を設定してください。',
    emptyNew: '新着データを取得できませんでした。「今すぐ更新」を押して再試行してください。',
    emptyBoard: 'このカテゴリにデータがないか、現在のフィルタに一致する項目がありません。',
    totalStars: '総スター', todayNew: '本日増加', downloadsHeat: 'ダウンロード', created: '作成日',
    growthWeek: '直近7日', growthMonth: '直近30日', growthRate: '増加率',
    estimated: '推定', ageTag: '{0}日前に作成', sparkTitle: 'Star推移',
    watchOn: 'ランキング通知を受け取る', watchOff: '通知を解除',
    compareAdd: '比較に追加', compareRemove: '比較を解除',
    detailIntro: '詳細紹介', projectData: 'プロジェクトデータ',
    dStars: 'スター数', dForks: 'フォーク数', dDownloads: 'ダウンロード', dToday: '本日増加',
    dWeek: '直近7日', dMonth: '直近30日', d90: '90日増加',
    dLang: '主要言語', dLicense: 'ライセンス', dIssues: '未解決Issue', forkRatio: 'フォーク/スター比',
    multiLang: '複数', dNote: 'フォーク/スター比が低いと導入の敷居やドキュメント不足を示します。高いほど実際の利用と二次開発が活発です。',
    aiSummary: 'AI解説', noHistory: '履歴がまだありません。数回更新すると推移が表示されます。',
    noAi: 'AI解説がまだありません。数回更新すると生成されます。', snapshots: '全{0}スナップショット',
    dataQuality: 'データ品質の注意', topics: '分野タグ',
    viewSource: 'ソースを見る ↗', viewReadme: 'READMEを見る ↗', starHistory: 'Star履歴 ↗',
    fastDownload: '⚡ ソースを高速ダウンロード', dlHint: '内蔵 KongAI 超高速ダウンローダーカーネル、ローカルに保存',
    dlStarting: '高速ダウンロードを開始中…', dlProgress: 'ダウンロード中 {0}%', dlDone: 'ダウンロード完了', dlFailed: 'ダウンロード失敗: {0}',
    dlOpen: 'ダウンロードフォルダを開く', dlPath: '保存先: {0}',
    viewHome: '公式サイト ↗', watchedOn: '🔔 通知を受信中', watchOffBtn: '🔕 ランキング通知',
    favTitles: ['詳細を読む', '保存', '傍観', 'お気に入りに追加'],
    health: '健全性', healthNone: 'データなし', healthArchived: 'アーカイブ済み', healthZombie: 'ゾンビ案件',
    healthActive: '活発', healthNormal: '普通',
    compareTitle: 'プロジェクト比較', metricCol: '指標',
    community: 'コミュニティ', communityScore: 'コミュニティスコア', commScoreShort: 'スコア',
    watchers: 'ウォッチャー', networkForks: 'ネットワークフォーク', openIssues: '未解決Issue',
    weeklyDownloads: '週間ダウンロード', alternatives: '代替品', noAlternatives: '代替品データなし',
    contributors: '主要コントリビューター', contributions: 'コントリビューション', noContributors: 'コントリビューターデータなし',
    devDesc: 'コントリビューション数による世界Top20開発者', devEmpty: '開発者ランキングを取得できませんでした。更新して再試行してください。',
    lastUpdateDays: '最終更新 {0}日前', unknown: '不明',
    devBoardTitle: '開発者ランキング',
    syncPreparing: 'データを準備中…', syncLoading: '読み込み中…', syncUpdating: '更新中…',
    syncFailed: '読み込み失敗', syncConnFail: '接続失敗', syncUpdated: '更新済み',
    syncJustNow: 'たった今', syncMin: '{0}分前', syncHour: '{0}時間前', syncDay: '{0}日前',
    syncPartial: '一部リアルタイムデータを縮小', noticePrefix: 'お知らせ: ',
    noticeSuffix: '。直近の成功データを表示中で、閲覧には影響しません。',
    syncStale: 'まもなく自動更新', syncBgWait: 'バックグラウンド更新中 — 引き続き閲覧できます…',
    syncBgUnavailable: '更新サービスを利用できないため前回データを保持しています',
    syncBgIncomplete: 'バックグラウンド更新が完了せず前回データを保持しています',
    syncBgDone: '更新済み', syncRefreshFail: 'データは更新されましたが表示更新に失敗 — アプリを再起動してください',
    syncAuto10: 'データが10分経過、自動更新中…', syncBgDots: 'バックグラウンド更新中…',
    numWan: '万', numYi: '億', introFallback: '学習と再利用に適したオープンソースプロジェクトです。',
    noiseArchived: 'アーカイブ済み', noiseCollection: 'リソース集', noiseForkRatio: 'フォーク率が低くスター操作の疑い', noiseZombie: '長期未更新', noiseTutorial: '一般的なチュートリアル集',
    imgExport: '書き出し', imgTotal: '計', imgItems: '件（上位 {0} 件を表示）',
    tokenLead: 'GitHub個人アクセストークンを入力すると更新頻度とダウンロード精度が大幅に向上します。未入力でも通常利用できます。',
    tokenLabel: '個人アクセストークン', tokenSave: '保存', tokenClear: 'クリア',
    tokenSetTip: 'トークン設定済み（空欄のまま保存すると維持）',
    tokenEmptyTip: 'トークンを入力するか「クリア」で削除してください',
    tokenSavedTip: '保存しました — 新しいトークンで更新中…', tokenSaveFail: '保存失敗', tokenClearedTip: 'トークンを削除しました',
    apiQuota: 'API 残り: {0}', rateLimitInfo: 'レート制限: {0}/{1}、リセット {2}',
    webhooks: 'Webhookプッシュ', webhookLead: '設定するとランキング入りなどのイベントがグループボットへ送信されます。',
    feishu: 'Feishu', dingtalk: 'DingTalk', slack: 'Slack',
    webhookPlaceholder: 'Webhook URLを入力（空欄で無効）', webhookSave: 'プッシュ設定を保存',
    webhookSaved: 'プッシュ設定を保存しました', webhookSaveFail: 'プッシュ設定の保存に失敗',
    webhookEnabled: '設定済み', webhookDisabled: '未設定',
    notifOnboard: '🔔 ウォッチ中の{0}が本日ランキング入りしました！',
    aboutTitle: '私たちについて', aboutSlogan: '詩と礼で家を伝え、技術で世界をつなぐ',
    cardCompany: '孔氏会社', companyName: '徐州孔氏ブランド発展有限公司',
    companyDesc: '孔氏は「地域の遊休資源を活性化する」ことを使命に、一つの統合中台で15の垂直プラットフォームを展開しています。人材・サービス探しから、設備・会場・車両のレンタル、宴会、技能学習、物品保管、デジタルサイト制作、地域広告、AIツール、コミュニティバーまで。各プラットフォームは独立運営しながら、同じ基盤技術を共有します。',
    companyTag1: '誠実', companyTag2: '詩礼伝家', companyTag3: '郷里を大切に', companyTag4: '垂直深耕',
    cardBrand: '孔愛ブランド', brandDesc: '孔愛はAIツールと日常ユーティリティを開発する孔氏傘下のソフトウェアブランドで、孔氏エコシステムのソフトウェアラインです。大模型・アカウント・テレビ・クラウドを自分の端末にインストールしてダブルクリックで起動するソフトにしました。現在10製品が公開中です。',
    brandF1: 'ローカル設置', brandF2: '買い切り', brandF3: 'データはローカル', productTags: '製品ラインナップ（10）',
    prod1: 'ADBテレビ助手',
    prod2: 'IDEアカウント助手',
    prod3: 'スクリーンショット助手',
    prod4: 'Baiduネットディスク助手',
    prod5: 'カントウ解析',
    prod6: '孔愛ジェントル',
    prod7: 'GEOマーケティング',
    prod8: 'SRCホワイトハット作業台',
    prod9: 'スーパーダウンローダー',
    prod10: '画面キャストプロ',
    cardContact: 'お問い合わせ', phoneWechat: '電話・WeChat同一', serviceHours: '営業時間', email: 'メール',
    onlineCS: 'オンラインサポート', feedback: 'フィードバック',
    cardOfficial: '公式サイト', kongshiSite: '孔氏本社 · https://kongshi.asia', kongaiSite: '孔愛公式 · https://kongai.kongshi.vip', githubRepo: 'GitHubリポジトリ · github.com/kongshipinpai/kongai-trending',
    kongshiSiteName: '孔氏本社', kongaiSiteName: '孔愛公式', githubRepoName: 'GitHubリポジトリ',
    licenseTitle: '利用ライセンス',
    licenseBody: '学習および個人利用のみ許可し、商用利用は禁止します。再利用・二次開発の場合は孔愛ブランドを明記し、目立つ場所に kongai.kongshi.vip へのクリック可能なリンクを残してください。',
    licenseLink: 'kongai.kongshi.vip を訪問 ↗',
    cardFollow: 'フォロー & 連絡', gzh: '公式アカウント', kefu: 'サポート', gzhTip: 'スキャンしてフォロー', kefuTip: 'スキャンしてサポート追加',
    donateTitle: '応援する', donateLead: 'このソフトウェアは完全無料です。お役に立てたらコーヒー一杯をご馳走ください。',
    wechatPay: 'WeChat Pay', alipay: 'Alipay', scanTip: '対応アプリでスキャンしてください',
  },
  fr: {
    appName: 'Observatoire IA KongAI', tagline: 'Classement mondial des projets open source en temps réel',
    searchPlaceholder: 'Rechercher nom, description, tags…', clearSearch: 'Effacer la recherche',
    langLabel: "Langue de l’interface", themeDark: 'Passer en mode sombre', themeLight: 'Passer en mode clair',
    refreshNow: 'Mettre à jour', refreshTitle: 'Actualiser les données',
    categories: 'Catégories', allBoard: 'Tous les projets', allBoardDesc: 'Fusionné toutes catégories, classement global',
    dailyNew: 'Nouveautés du jour', dailyNewDesc: 'Projets populaires créés ces 7 derniers jours',
    newDescCount: '7 derniers jours · {0} nouveaux projets',
    developerBoard: 'Classement des développeurs', realtime: 'Chaleur en direct', realtimeTitle: 'Étoiles réelles de la dernière heure (GitHub Archive)', trending: 'Tendance du jour', starEvents: 'étoiles', noRealtime: 'Données en cours de chargement en arrière-plan',
    tokenSetting: '⚙ Paramètres', tokenNote: 'Un jeton accélère les mises à jour',
    downloadPath: 'Dossier de téléchargement', downloadPathLead: 'Les zips source sont enregistrés ici ; laissez vide pour le dossier par défaut Téléchargements/KongAI.',
    downloadPathPh: 'ex. D:/Téléchargements/KongAI', pickFolder: 'Choisir un dossier', savePath: 'Enregistrer le dossier',
    pathSaved: 'Dossier enregistré', pathSaveFail: 'Échec de l’enregistrement', pathPicked: 'Dossier sélectionné', pathPickFail: 'Impossible d’ouvrir le sélecteur, saisissez le chemin manuellement',
    dlPause: 'Pause', dlResume: 'Reprendre', dlDelete: 'Supprimer', dlPaused: 'En pause', dlDeleted: 'Supprimé',
    dlQuickDone: 'Téléchargé', dlQuickFail: 'Échec du téléchargement : {0}',
    loadMore: 'Charger plus ({0} restants)', selfLabel: 'Cette app', sortByTime: 'Plus récents', sortByStars: 'Par étoiles', starOnGithub: '⭐ Star sur GitHub', dlReleaseDownloading: 'Téléchargement du paquet', dlSourceFallback: 'Aucun paquet de version — téléchargement des sources', actDownload: 'Télécharger', actCompare: 'Comparer', actWatch: 'Alerter', actWatched: 'Actif',
    selfIntro: 'AI Find — un poste de décision pour projets open-source par KongAI.',
    selfDetail: 'AI Find est un outil de bureau pour découvrir, filtrer et comparer des projets open-source : classements mondiaux, six langues, chaleur en direct et téléchargeur ultra-rapide intégré.',
    selfAi: '【Qu’est-ce que c’est】Poste de travail KongAI.【Pour qui】Développeurs et passionnés d’open-source.【Prise en main】Installer et lancer.【Risques】Usage personnel et apprentissage uniquement, usage commercial interdit.',

    aboutUs: 'À propos ⓘ', donate: 'Nous soutenir ❤️',
    tab_stars: 'Étoiles', tab_downloads: 'Téléchargements', tab_rising: 'Tendances', tab_new: 'Nouveaux',
    tab_week: 'Hebdo', tab_month: 'Mensuel', tab_velocity: 'Révélations',
    statCount: 'Projets', statTop: 'Étoiles du top', statTime: 'Dernière MAJ', unitCount: 'projets',
    allLang: 'Toutes langues', allLicense: 'Toutes licences', allUpdate: 'Toute date',
    upd7: '7 derniers jours', upd30: '30 derniers jours', upd90: '90 derniers jours', allTopic: 'Tous tags',
    filterLangTitle: 'Filtrer par langue', filterLicenseTitle: 'Filtrer par licence',
    filterUpdateTitle: 'Filtrer par date', filterTopicTitle: 'Filtrer par tag',
    hideNoise: 'Masquer le bruit', hideNoiseTitle: 'Masquer les projets signalés comme bruit', unmarked: 'Non marqué',
    readLater: 'À lire', readLaterTitle: 'Uniquement les favoris de lecture', favorites: 'Favoris', favTitleBtn: 'Mes favoris seulement',
    listView: 'Liste', gridView: 'Grille', viewTitle: 'Basculer liste / grille',
    csvTitle: 'Exporter la liste en CSV', jsonTitle: 'Exporter la liste en JSON',
    imageTitle: 'Exporter les 20 premiers en PNG', image: 'Image',
    exportEmpty: 'Liste vide, rien à exporter.',
    csvHead: ['Rang', 'Nom CN', 'Nom', 'Nom complet', 'Description', 'Langage', 'Licence', 'Étoiles', 'Forks', "Aujourd’hui", '7 jours', 'Lien'],
    compare: 'Comparer', notSelected: 'Non sélectionné', startCompare: 'Comparer', clear: 'Effacer',
    keyUpDown: 'naviguer', keyOpen: 'Ouvrir détails', keyFav: 'Favori', keySearch: 'Recherche',
    keyAbout: 'À propos', keyClose: 'Fermer',
    favCycle: 'Cliquez ⭐ pour cycle : Analyse → Favori → Surveiller',
    loadingMain: 'Récupération des classements mondiaux…', loadingSub: 'Premier chargement en quelques secondes, puis instantané',
    searchResult: 'Résultats', newBoard: 'Nouveautés du jour',
    searchDesc: '{0} projets trouvés sur tout le site', newDescSince: 'Projets populaires créés depuis {0} (données réelles)',
    newDescDefault: 'Projets populaires créés ces 7 derniers jours (données réelles)',
    newAggregate: 'Agrégat de tout le site, sans distinction de catégorie',
    emptySearch: 'Aucun résultat. Essayez un autre mot-clé.',
    emptyReadLater: 'La liste À lire est vide — cliquez ⭐ sur un projet pour marquer Analyse ou Favori.',
    emptyNew: 'Nouveautés indisponibles. Cliquez « Mettre à jour » pour réessayer.',
    emptyBoard: 'Aucune donnée dans cette catégorie, ou aucun résultat pour ces filtres.',
    totalStars: 'Total étoiles', todayNew: "Aujourd’hui", downloadsHeat: 'Téléchargements', created: 'Créé le',
    growthWeek: '7 jours', growthMonth: '30 jours', growthRate: 'Croissance',
    estimated: 'est.', ageTag: 'Créé il y a {0} jours', sparkTitle: 'Tendance des étoiles',
    watchOn: 'Surveiller le classement', watchOff: 'Arrêter la surveillance',
    compareAdd: 'Ajouter à la comparaison', compareRemove: 'Retirer',
    detailIntro: 'Détails', projectData: 'Données du projet',
    dStars: 'Étoiles', dForks: 'Forks', dDownloads: 'Téléchargements', dToday: "Aujourd’hui",
    dWeek: '7 jours', dMonth: '30 jours', d90: '90 jours',
    dLang: 'Langage', dLicense: 'Licence', dIssues: 'Issues ouvertes', forkRatio: 'Ratio Fork/Étoile',
    multiLang: 'Multiple', dNote: 'Un faible ratio fork/étoile indique souvent une courbe d’apprentissage raide ou une documentation faible ; un ratio élevé signale plus d’usage réel et de développement secondaire.',
    aiSummary: 'Analyse IA', noHistory: 'Pas encore d’historique — mettez à jour quelques fois pour voir la tendance.',
    noAi: 'Pas encore d’analyse IA — mettez à jour quelques fois pour la générer.', snapshots: '{0} instantanés',
    dataQuality: 'Qualité des données', topics: 'Sujets',
    viewSource: 'Voir le code ↗', viewReadme: 'Voir le README ↗', starHistory: 'Historique ↗',
    fastDownload: '⚡ Téléchargement rapide', dlHint: 'Moteur de téléchargement ultra-rapide KongAI intégré, enregistrement local',
    dlStarting: 'Démarrage du téléchargement…', dlProgress: 'Téléchargement {0}%', dlDone: 'Terminé', dlFailed: 'Échec: {0}',
    dlOpen: 'Ouvrir le dossier', dlPath: 'Enregistré dans : {0}',
    viewHome: 'Site web ↗', watchedOn: '🔔 Surveillance active', watchOffBtn: '🔕 Surveiller',
    favTitles: ['Analyse', 'Favori', 'Surveillance', 'Marquer favori'],
    health: 'Santé', healthNone: 'Aucune donnée', healthArchived: 'Archivé', healthZombie: 'Projet zombie',
    healthActive: 'Actif', healthNormal: 'Normal',
    compareTitle: 'Comparaison', metricCol: 'Métrique',
    community: 'Communauté', communityScore: 'Score communauté', commScoreShort: 'Score',
    watchers: 'Observateurs', networkForks: 'Forks réseau', openIssues: 'Issues ouvertes',
    weeklyDownloads: 'Téléchargements hebdo', alternatives: 'Alternatives', noAlternatives: 'Aucune alternative',
    contributors: 'Contributeurs clés', contributions: 'Contributions', noContributors: 'Aucune donnée de contributeur',
    devDesc: 'Top 20 mondial des développeurs par contributions', devEmpty: 'Classement des développeurs indisponible — mettez à jour.',
    lastUpdateDays: 'Mise à jour il y a {0} j', unknown: 'Inconnu',
    devBoardTitle: 'Classement des développeurs',
    syncPreparing: 'Préparation des données…', syncLoading: 'Chargement…', syncUpdating: 'Mise à jour…',
    syncFailed: 'Échec du chargement', syncConnFail: 'Connexion échouée', syncUpdated: 'Mis à jour',
    syncJustNow: "À l’instant", syncMin: 'Il y a {0} min', syncHour: 'Il y a {0} h', syncDay: 'Il y a {0} j',
    syncPartial: 'Données temps réel partielles', noticePrefix: 'Remarque : ',
    noticeSuffix: '. Dernières données réussies affichées ; la consultation n’est pas affectée.',
    syncStale: 'Actualisation auto bientôt', syncBgWait: 'Mise à jour en arrière-plan — vous pouvez continuer à consulter…',
    syncBgUnavailable: 'Service de mise à jour indisponible, anciennes données conservées',
    syncBgIncomplete: 'Mise à jour en arrière-plan incomplète, anciennes données conservées',
    syncBgDone: 'Mis à jour', syncRefreshFail: 'Données mises à jour mais affichage échoué — redémarrez l’application',
    syncAuto10: 'Données âgées de 10 min, actualisation auto…', syncBgDots: 'Mise à jour en arrière-plan…',
    numWan: 'k', numYi: 'M', introFallback: 'Projet open-source, adapté à l’apprentissage et à la réutilisation.',
    noiseArchived: 'Archivé', noiseCollection: 'Liste de ressources', noiseForkRatio: 'Faible taux de forks (stars suspectes)', noiseZombie: 'Inactif', noiseTutorial: 'Liste de tutoriels générique',
    imgExport: 'Exporté', imgTotal: 'Total', imgItems: 'éléments (top {0} affichés)',
    tokenLead: 'Un jeton d’accès personnel GitHub améliore la fréquence de mise à jour et la précision des téléchargements. Fonctionne aussi sans jeton.',
    tokenLabel: 'Jeton d’accès personnel', tokenSave: 'Enregistrer', tokenClear: 'Effacer',
    tokenSetTip: 'Jeton défini (laissez vide pour conserver)',
    tokenEmptyTip: 'Saisissez un jeton ou utilisez Effacer pour le supprimer',
    tokenSavedTip: 'Enregistré — mise à jour avec le nouveau jeton…', tokenSaveFail: 'Échec de l’enregistrement', tokenClearedTip: 'Jeton supprimé',
    apiQuota: 'Quota API restant : {0}', rateLimitInfo: 'Limite : {0}/{1}, réinitialisation {2}',
    webhooks: 'Push Webhook', webhookLead: 'Une fois configuré, les événements sont poussés vers les bots de groupe.',
    feishu: 'Feishu', dingtalk: 'DingTalk', slack: 'Slack',
    webhookPlaceholder: 'URL du Webhook (vide pour désactiver)', webhookSave: 'Enregistrer les webhooks',
    webhookSaved: 'Webhooks enregistrés', webhookSaveFail: 'Échec de l’enregistrement des webhooks',
    webhookEnabled: 'Configurés', webhookDisabled: 'Non configurés',
    notifOnboard: '🔔 {0} que vous suivez est classé aujourd’hui !',
    aboutTitle: 'À propos', aboutSlogan: 'Poésie et rites à la maison, la technologie relie le monde',
    cardCompany: 'Entreprise Kongshi', companyName: 'Xuzhou Kongshi Brand Development Co., Ltd.',
    companyDesc: 'Kongshi a pour mission de valoriser les ressources locales inutilisees. Une plateforme unifiee porte quinze services verticaux : trouver des personnes et des services, louer equipements, lieux et vehicules, banquets, apprentissage, stockage, sites numeriques, publicite locale, outils IA et bars de quartier. Chaque plateforme fonctionne de maniere autonome tout en partageant la meme technologie de base.',
    companyTag1: 'Intégrité', companyTag2: 'Poésie & Rites', companyTag3: 'Bienveillance', companyTag4: 'Approfondissement vertical',
    cardBrand: 'Marque KongAI', brandDesc: 'KongAI est la marque logicielle de Kongshi dediee aux outils IA et aux utilitaires du quotidien, une ligne de produits de l ecosysteme Kongshi. Nous transformons modeles, comptes, TV et cloud en logiciels installes sur votre appareil, pret a l emploi. Dix produits sont en ligne.',
    brandF1: 'Installé localement', brandF2: 'Achat unique', brandF3: 'Données locales', productTags: 'Gamme de produits (10)',
    prod1: 'Assistant TV ADB',
    prod2: 'Assistant compte IDE',
    prod3: 'Assistant capture d’écran',
    prod4: 'Assistant Baidu Netdisk',
    prod5: 'KanTou Insight',
    prod6: 'KongAI Gentle',
    prod7: 'Marketing GEO',
    prod8: 'Atelier Whitehat SRC',
    prod9: 'Super téléchargeur',
    prod10: 'Cast Pro',
    cardContact: 'Contact', phoneWechat: 'Tél / WeChat', serviceHours: 'Horaires', email: 'E-mail',
    onlineCS: 'Support en ligne', feedback: 'Retour d’information',
    cardOfficial: 'Sites officiels', kongshiSite: 'Site Kongshi · https://kongshi.asia', kongaiSite: 'Site KongAI officiel · https://kongai.kongshi.vip', githubRepo: 'Dépôt GitHub · github.com/kongshipinpai/kongai-trending',
    kongshiSiteName: 'Site Kongshi', kongaiSiteName: 'Site KongAI officiel', githubRepoName: 'Dépôt GitHub',
    licenseTitle: 'Licence d’utilisation',
    licenseBody: 'Réservé à l’apprentissage et à un usage personnel. Tout usage commercial est interdit. En cas de réutilisation, vous devez créditer KongAI et afficher un lien cliquable vers kongai.kongshi.vip bien visible.',
    licenseLink: 'Visiter kongai.kongshi.vip ↗',
    cardFollow: 'Suivez-nous', gzh: 'Compte officiel', kefu: 'Support', gzhTip: 'Scannez pour suivre', kefuTip: 'Scannez pour contacter',
    donateTitle: 'Nous soutenir', donateLead: 'Ce logiciel est entièrement gratuit. S’il vous aide, vous pouvez nous offrir un café.',
    wechatPay: 'WeChat Pay', alipay: 'Alipay', scanTip: 'Scannez avec l’application correspondante',
  },
  ru: {
    appName: 'Обсерватория ИИ KongAI', tagline: 'Глобальный рейтинг проектов с открытым кодом в реальном времени',
    searchPlaceholder: 'Поиск по названию, описанию, тегам…', clearSearch: 'Очистить поиск',
    langLabel: 'Язык интерфейса', themeDark: 'Включить тёмную тему', themeLight: 'Включить светлую тему',
    refreshNow: 'Обновить', refreshTitle: 'Обновить данные',
    categories: 'Категории', allBoard: 'Все проекты', allBoardDesc: 'Объединено по всем категориям, общий рейтинг',
    dailyNew: 'Новые сегодня', dailyNewDesc: 'Популярные репозитории за последние 7 дней',
    newDescCount: 'Последние 7 дней · {0} новых проектов',
    developerBoard: 'Рейтинг разработчиков', realtime: 'Актуальный рейтинг', realtimeTitle: 'Реальные звёзды за последний час (GitHub Archive)', trending: 'Тренды сегодня', starEvents: 'звёзд', noRealtime: 'Данные загружаются в фоне, попробуйте позже',
    tokenSetting: '⚙ Настройки', tokenNote: 'Токен ускоряет обновление',
    downloadPath: 'Папка загрузок', downloadPathLead: 'Исходники сохраняются сюда; оставьте пустым для папки по умолчанию «Загрузки/KongAI».',
    downloadPathPh: 'например D:/Downloads/KongAI', pickFolder: 'Выбрать папку', savePath: 'Сохранить папку',
    pathSaved: 'Папка загрузок сохранена', pathSaveFail: 'Ошибка сохранения', pathPicked: 'Папка выбрана', pathPickFail: 'Не удалось открыть выбор папки, введите путь вручную',
    dlPause: 'Пауза', dlResume: 'Продолжить', dlDelete: 'Удалить', dlPaused: 'Приостановлено', dlDeleted: 'Удалено',
    dlQuickDone: 'Загружено', dlQuickFail: 'Ошибка загрузки: {0}',
    loadMore: 'Показать ещё (осталось {0})', selfLabel: 'Это приложение', sortByTime: 'Новые', sortByStars: 'По звёздам', starOnGithub: '⭐ Поставить Star на GitHub', dlReleaseDownloading: 'Загрузка установочного пакета', dlSourceFallback: 'Нет установочного пакета — загружаются исходники', actDownload: 'Скачать', actCompare: 'Сравнить', actWatch: 'Уведомить', actWatched: 'Включено',
    selfIntro: 'AI Find — рабочее место для решений по открытым проектам от KongAI.',
    selfDetail: 'AI Find — настольный инструмент для поиска, фильтрации и сравнения open-source проектов: общий рейтинг, шесть языков, актуальная теплота и встроенный сверхбыстрый загрузчик.',
    selfAi: '【是什么】Рабочее место KongAI для open-source.【适合谁】Разработчикам и любителям open-source.【上手门槛】Установить и запустить.【风险提示】Только для обучения и личного использования, коммерческое использование запрещено.',

    aboutUs: 'О нас ⓘ', donate: 'Поддержать ❤️',
    tab_stars: 'Звёзды', tab_downloads: 'Загрузки', tab_rising: 'В тренде', tab_new: 'Новые',
    tab_week: 'Неделя', tab_month: 'Месяц', tab_velocity: 'Тёмные лошадки',
    statCount: 'Проекты', statTop: 'Звёзды лидера', statTime: 'Обновление', unitCount: 'шт.',
    allLang: 'Все языки', allLicense: 'Все лицензии', allUpdate: 'Любое время',
    upd7: 'за 7 дней', upd30: 'за 30 дней', upd90: 'за 90 дней', allTopic: 'Все теги',
    filterLangTitle: 'Фильтр по языку', filterLicenseTitle: 'Фильтр по лицензии',
    filterUpdateTitle: 'Фильтр по дате', filterTopicTitle: 'Фильтр по тегу',
    hideNoise: 'Скрыть шум', hideNoiseTitle: 'Скрыть проекты, помеченные как шум', unmarked: 'Не указано',
    readLater: 'Прочитать позже', readLaterTitle: 'Только отложенные', favorites: 'Избранное', favTitleBtn: 'Только моё избранное',
    listView: 'Список', gridView: 'Сетка', viewTitle: 'Переключить вид',
    csvTitle: 'Экспорт списка в CSV', jsonTitle: 'Экспорт списка в JSON',
    imageTitle: 'Экспорт топ-20 в PNG', image: 'Изображение',
    exportEmpty: 'Список пуст — нечего экспортировать.',
    csvHead: ['Место', 'Китайское имя', 'Имя', 'Полное имя', 'Описание', 'Язык', 'Лицензия', 'Звёзды', 'Форки', 'Сегодня', 'за 7 дней', 'Ссылка'],
    compare: 'Сравнить', notSelected: 'Не выбрано', startCompare: 'Сравнить', clear: 'Очистить',
    keyUpDown: 'навигация', keyOpen: 'Открыть', keyFav: 'В избранное', keySearch: 'Поиск',
    keyAbout: 'О нас', keyClose: 'Закрыть',
    favCycle: 'Нажмите ⭐: Изучить → Сохранить → Наблюдать',
    loadingMain: 'Загрузка глобального рейтинга…', loadingSub: 'Первая загрузка несколько секунд, затем мгновенно',
    searchResult: 'Результаты поиска', newBoard: 'Новые сегодня',
    searchDesc: 'Найдено {0} проектов по всему сайту', newDescSince: 'Популярные репозитории с {0} (реальные данные)',
    newDescDefault: 'Популярные репозитории за последние 7 дней (реальные данные)',
    newAggregate: 'Общий список по всему сайту, без разделения по категориям',
    emptySearch: 'Совпадений нет. Попробуйте другой запрос.',
    emptyReadLater: 'Список «Позже» пуст — нажмите ⭐, чтобы отметить Изучить или Сохранить.',
    emptyNew: 'Новые данные недоступны. Нажмите «Обновить» для повтора.',
    emptyBoard: 'В этой категории нет данных или нет совпадений с фильтрами.',
    totalStars: 'Всего звёзд', todayNew: 'За сегодня', downloadsHeat: 'Загрузки', created: 'Создан',
    growthWeek: 'за 7 дней', growthMonth: 'за 30 дней', growthRate: 'Рост',
    estimated: 'оценка', ageTag: 'Создан {0} дн. назад', sparkTitle: 'Динамика звёзд',
    watchOn: 'Следить за рейтингом', watchOff: 'Отключить слежение',
    compareAdd: 'Добавить к сравнению', compareRemove: 'Убрать сравнение',
    detailIntro: 'Подробности', projectData: 'Данные проекта',
    dStars: 'Звёзды', dForks: 'Форки', dDownloads: 'Загрузки', dToday: 'За сегодня',
    dWeek: 'за 7 дней', dMonth: 'за 30 дней', d90: 'за 90 дней',
    dLang: 'Язык', dLicense: 'Лицензия', dIssues: 'Открытые issue', forkRatio: 'Форк/Звезда',
    multiLang: 'Несколько', dNote: 'Низкое отношение форков к звёздам обычно означает высокий порог входа или слабую документацию; высокое — больше реального использования и доработок.',
    aiSummary: 'Анализ ИИ', noHistory: 'Истории пока нет — обновите несколько раз, чтобы увидеть тренд.',
    noAi: 'Анализа пока нет — обновите несколько раз для генерации.', snapshots: 'Всего снимков: {0}',
    dataQuality: 'Качество данных', topics: 'Темы',
    viewSource: 'Исходный код ↗', viewReadme: 'README ↗', starHistory: 'История звёзд ↗',
    fastDownload: '⚡ Быстрая загрузка исходников', dlHint: 'Встроенный сверхбыстрый загрузчик KongAI, сохраняет локально',
    dlStarting: 'Запуск быстрой загрузки…', dlProgress: 'Загрузка {0}%', dlDone: 'Загрузка завершена', dlFailed: 'Ошибка загрузки: {0}',
    dlOpen: 'Открыть папку загрузок', dlPath: 'Сохранено в: {0}',
    viewHome: 'Сайт ↗', watchedOn: '🔔 Слежение активно', watchOffBtn: '🔕 Следить за рейтингом',
    favTitles: ['Изучить', 'Сохранить', 'Наблюдать', 'В избранное'],
    health: 'Состояние', healthNone: 'Нет данных', healthArchived: 'В архиве', healthZombie: 'Зомби-проект',
    healthActive: 'Активен', healthNormal: 'Обычный',
    compareTitle: 'Сравнение проектов', metricCol: 'Показатель',
    community: 'Сообщество', communityScore: 'Оценка сообщества', commScoreShort: 'Оценка',
    watchers: 'Наблюдатели', networkForks: 'Сетевые форки', openIssues: 'Открытые issue',
    weeklyDownloads: 'Загрузки за неделю', alternatives: 'Альтернативы', noAlternatives: 'Нет данных об альтернативах',
    contributors: 'Ключевые вкладчики', contributions: 'Вклад', noContributors: 'Нет данных о вкладчиках',
    devDesc: 'Топ-20 разработчиков мира по вкладу', devEmpty: 'Рейтинг разработчиков недоступен — обновите данные.',
    lastUpdateDays: 'Обновлён {0} дн назад', unknown: 'Неизвестно',
    devBoardTitle: 'Рейтинг разработчиков',
    syncPreparing: 'Подготовка данных…', syncLoading: 'Загрузка…', syncUpdating: 'Обновление…',
    syncFailed: 'Ошибка загрузки', syncConnFail: 'Нет соединения', syncUpdated: 'Обновлено',
    syncJustNow: 'Только что', syncMin: '{0} мин назад', syncHour: '{0} ч назад', syncDay: '{0} дн назад',
    syncPartial: 'Часть данных недоступна', noticePrefix: 'Внимание: ',
    noticeSuffix: '. Показаны последние успешные данные; просмотр не нарушен.',
    syncStale: 'Скоро автообновление', syncBgWait: 'Фоновая загрузка — вы можете продолжать просмотр…',
    syncBgUnavailable: 'Служба обновления недоступна, сохранены прежние данные',
    syncBgIncomplete: 'Фоновое обновление не завершено, сохранены прежние данные',
    syncBgDone: 'Обновлено', syncRefreshFail: 'Данные обновлены, но отображение не обновилось — перезапустите приложение',
    syncAuto10: 'Данным 10 минут, автообновление…', syncBgDots: 'Фоновое обновление…',
    numWan: ' тыс', numYi: ' млн', introFallback: 'Проект с открытым кодом, подходит для обучения и доработки.',
    noiseArchived: 'В архиве', noiseCollection: 'Подборка ресурсов', noiseForkRatio: 'Низкое отношение форков (возможная накрутка)', noiseZombie: 'Давно не обновлялся', noiseTutorial: 'Общая подборка обучающих материалов',
    imgExport: 'Экспорт', imgTotal: 'Всего', imgItems: 'элементов (показаны первые {0})',
    tokenLead: 'Личный токен доступа GitHub повышает частоту обновлений и точность загрузок. Работает и без токена.',
    tokenLabel: 'Личный токен доступа', tokenSave: 'Сохранить', tokenClear: 'Очистить',
    tokenSetTip: 'Токен установлен (оставьте пустым, чтобы сохранить)',
    tokenEmptyTip: 'Введите токен или нажмите «Очистить» для удаления',
    tokenSavedTip: 'Сохранено — обновление с новым токеном…', tokenSaveFail: 'Ошибка сохранения', tokenClearedTip: 'Токен удалён',
    apiQuota: 'Остаток API: {0}', rateLimitInfo: 'Лимит: {0}/{1}, сброс {2}',
    webhooks: 'Push-уведомления', webhookLead: 'После настройки события направляются в групповые боты.',
    feishu: 'Feishu', dingtalk: 'DingTalk', slack: 'Slack',
    webhookPlaceholder: 'URL Webhook (пусто — отключить)', webhookSave: 'Сохранить настройки',
    webhookSaved: 'Настройки сохранены', webhookSaveFail: 'Ошибка сохранения настроек',
    webhookEnabled: 'Настроено', webhookDisabled: 'Не настроено',
    notifOnboard: '🔔 {0}, за которым вы следите, сегодня в рейтинге!',
    aboutTitle: 'О нас', aboutSlogan: 'Поэзия и ритуал в доме, технологии-connect мир',
    cardCompany: 'Компания Kongshi', companyName: 'Xuzhou Kongshi Brand Development Co., Ltd.',
    companyDesc: 'Миссия Kongshi - оживить неиспользуемые местные ресурсы. Единая платформа объединяет 15 вертикальных сервисов: поиск людей и услуг, аренда оборудования, площадок и автомобилей, банкеты, обучение, хранение вещей, цифровые сайты, местная реклама, ИИ-инструменты и общественные бары. Каждая платформа работает независимо, используя общую технологическую основу.',
    companyTag1: 'Честность', companyTag2: 'Поэзия и ритуал', companyTag3: 'Доброжелательность', companyTag4: 'Глубокая специализация',
    cardBrand: 'Бренд KongAI', brandDesc: 'KongAI - программный бренд Kongshi, сосредоточенный на ИИ-инструментах и повседневных утилитах, часть экосистемы Kongshi. Мы превращаем модели, аккаунты, ТВ и облако в программы, установленные на вашем устройстве. Сейчас доступно 10 продуктов.',
    brandF1: 'Локальная установка', brandF2: 'Разовая покупка', brandF3: 'Данные локально', productTags: 'Линейка продуктов (10)',
    prod1: 'ADB TV-помощник',
    prod2: 'Помощник аккаунтов IDE',
    prod3: 'Помощник скриншотов',
    prod4: 'Помощник Baidu Netdisk',
    prod5: 'KanTou Insight',
    prod6: 'KongAI Gentle',
    prod7: 'GEO-маркетинг',
    prod8: 'Whitehat-стол SRC',
    prod9: 'Супер-загрузчик',
    prod10: 'Трансляция Pro',
    cardContact: 'Контакты', phoneWechat: 'Тел. / WeChat', serviceHours: 'Часы работы', email: 'Почта',
    onlineCS: 'Онлайн-поддержка', feedback: 'Обратная связь',
    cardOfficial: 'Официальные сайты', kongshiSite: 'Сайт Kongshi · https://kongshi.asia', kongaiSite: 'Официальный KongAI · https://kongai.kongshi.vip', githubRepo: 'Репозиторий GitHub · github.com/kongshipinpai/kongai-trending',
    kongshiSiteName: 'Сайт Kongshi', kongaiSiteName: 'Официальный KongAI', githubRepoName: 'Репозиторий GitHub',
    licenseTitle: 'Лицензия и использование',
    licenseBody: 'Только для обучения и личного пользования. Коммерческое использование запрещено. При повторном использовании необходимо указать KongAI и разместить заметную кликабельную ссылку на kongai.kongshi.vip.',
    licenseLink: 'Перейти на kongai.kongshi.vip ↗',
    cardFollow: 'Следите за нами', gzh: 'Официальный аккаунт', kefu: 'Поддержка', gzhTip: 'Сканируйте, чтобы следить', kefuTip: 'Сканируйте для связи',
    donateTitle: 'Поддержать нас', donateLead: 'Программа полностью бесплатна. Если она вам помогла, угостите нас кофе.',
    wechatPay: 'WeChat Pay', alipay: 'Alipay', scanTip: 'Сканируйте в нужном приложении',
  },
};

/* ---------------- 多语内容生成 ----------------
 * 数据源（intro/detail/aiSummary）只有中文精准文案，非中文语种用下列模板即时生成，
 * 不依赖在线翻译、不改缓存结构。中文继续用种子库/后端的精准内容。
 */
// 榜单非中文详情的功能特性：英文 topic 关键词 → 五语特性短语。
// 顺序 [en, ko, ja, fr, ru]，与 LANGS 中非中文顺序一致。
const GEN_FEAT = [
  [/ai|llm|agent|machine|learning|GPT|大模型|智能体/i, [
    ['Task automation and model calls', 'Context and prompt management', 'API integration', 'Result visualization'],
    ['작업 자동화 및 모델 호출', '컨텍스트·프롬프트 관리', 'API 연동', '결과 시각화'],
    ['タスク自動化とモデル呼び出し', 'コンテキスト・プロンプト管理', 'API連携', '結果の可視化'],
    ['Automatisation des tâches et appels de modèles', 'Gestion du contexte et des prompts', 'Intégration API', 'Visualisation des résultats'],
    ['Автоматизация задач и вызовы моделей', 'Управление контекстом и запросами', 'Интеграция API', 'Визуализация результатов'],
  ]],
  [/dev(?!ops)|editor|code|programming|compiler|python|javascript|rust|\bgo\b|golang|java|开发|编程|编辑器/i, [
    ['Code editing and autocompletion', 'Build and debug tooling', 'Dependency management', 'Plugin extensions'],
    ['코드 편집·자동완성', '빌드·디버그 도구', '의존성 관리', '플러그인 확장'],
    ['コード編集・自動補完', 'ビルド・デバッグ', '依存関係管理', 'プラグイン拡張'],
    ['Édition et autocomplétion de code', 'Outils de build et débogage', 'Gestion des dépendances', 'Extensions par plugins'],
    ['Редактирование и автодополнение кода', 'Сборка и отладка', 'Управление зависимостями', 'Расширения плагинов'],
  ]],
  [/web|frontend|react|vue|angular|browser|前端|网页/i, [
    ['Component-based development', 'Routing and state management', 'Responsive layout', 'Production builds'],
    ['컴포넌트 기반 개발', '라우팅·상태 관리', '반응형 레이아웃', '프로덕션 빌드'],
    ['コンポーネント指向開発', 'ルーティング・状態管理', 'レスポンシブ対応', '本番ビルド'],
    ['Dévelopment par composants', 'Routage et gestion d’état', 'Mise en page responsive', 'Builds de production'],
    ['Компонентная разработка', 'Маршрутизация и состояние', 'Адаптивная вёрстка', 'Производственные сборки'],
  ]],
  [/database|sql|mysql|postgres|redis|mongo|数据库/i, [
    ['Data modeling and SQL queries', 'Index optimization', 'Backup and recovery', 'Visual management'],
    ['데이터 모델링·SQL 쿼리', '인덱스 최적화', '백업·복구', '시각적 관리'],
    ['データモデリング・SQLクエリ', 'インデックス最適化', 'バックアップ・復元', 'ビジュアル管理'],
    ['Modélisation et requêtes SQL', 'Optimisation des index', 'Sauvegarde et restauration', 'Gestion visuelle'],
    ['Моделирование данных и SQL', 'Оптимизация индексов', 'Резервное копирование', 'Визуальное управление'],
  ]],
  [/security|pentest|vulnerab|hack|网络安全|渗透|漏洞/i, [
    ['Vulnerability detection', 'Traffic analysis', 'Permission checks', 'Report export'],
    ['취약점 탐지', '트래픽 분석', '권한 검사', '보고서 내보내기'],
    ['脆弱性検出', 'トラフィック分析', '権限チェック', 'レポート出力'],
    ['Détection des vulnérabilités', 'Analyse du trafic', 'Vérification des permissions', 'Export de rapports'],
    ['Обнаружение уязвимостей', 'Анализ трафика', 'Проверка прав', 'Экспорт отчётов'],
  ]],
  [/devops|docker|kubernetes|k8s|container|monitor|continuous.integration|\bci\b|\bcd\b|运维|容器|监控/i, [
    ['Automated build and deploy', 'Container orchestration', 'Monitoring and alerts', 'Configuration management'],
    ['자동 빌드·배포', '컨테이너 오케스트레이션', '모니터링·알림', '구성 관리'],
    ['自動ビルド・デプロイ', 'コンテナオーケストレーション', '監視・アラート', '構成管理'],
    ['Build et déploiement automatiques', 'Orchestration de conteneurs', 'Surveillance et alertes', 'Gestion de la configuration'],
    ['Автоматическая сборка и развёртывание', 'Оркестрация контейнеров', 'Мониторинг и оповещения', 'Управление конфигурацией'],
  ]],
  [/data|viz|chart|dashboard|analytics|数据|可视化/i, [
    ['Chart drawing', 'Interactive dashboards', 'Data cleaning', 'Multi-format export'],
    ['차트 그리기', '대화형 대시보드', '데이터 정제', '다양한 형식 내보내기'],
    ['チャート描画', 'インタラクティブダッシュボード', 'データクレンジング', '複数形式エクスポート'],
    ['Création de graphiques', 'Tableaux de bord interactifs', 'Nettoyage des données', 'Export multi-formats'],
    ['Построение графиков', 'Интерактивные панели', 'Очистка данных', 'Экспорт в несколько форматов'],
  ]],
  [/note|markdown|wiki|doc|book|笔记|文档/i, [
    ['Live preview editing', 'Backlinks and tags', 'Local-first storage', 'Multi-device sync'],
    ['실시간 미리보기 편집', '백링크·태그', '로컬 우선 저장', '다중 기기 동기화'],
    ['ライブプレビュー編集', 'バックリンク・タグ', 'ローカルファースト保存', 'マルチデバイス同期'],
    ['Édition avec aperçu en direct', 'Liens rétrogrades et étiquettes', 'Stockage local prioritaire', 'Synchronisation multi-appareils'],
    ['Редактирование с предпросмотром', 'Обратные ссылки и теги', 'Локальное хранение', 'Синхронизация между устройствами'],
  ]],
  [/awesome|resource|list|collection|curated|资源|合集|清单/i, [
    ['Curated resource categories', 'Continuously updated links', 'Getting-started paths', 'Community maintained'],
    ['엄선된 리소스 분류', '지속 업데이트 링크', '입문 가이드', '커뮤니티 유지관리'],
    ['厳選されたリソース分類', '継続更新リンク', '入門ロードマップ', 'コミュニティ保守'],
    ['Catégories de ressources sélectionnées', 'Liens régulièrement mis à jour', 'Parcours de démarrage', 'Maintenu par la communauté'],
    ['Подборка категорий ресурсов', 'Постоянно обновляемые ссылки', 'Пути начала работы', 'Поддерживается сообществом'],
  ]],
  [/cli|terminal|shell|command|命令行|终端/i, [
    ['Runs directly in terminal', 'Scriptable workflows', 'Low resource usage', 'Easy CI integration'],
    ['터미널에서 직접 실행', '스크립트 자동화', '낮은 리소스 사용', 'CI 연동 용이'],
    ['ターミナルで直接実行', 'スクリプト化対応', '低リソース使用', 'CI連携が容易'],
    ['Exécution directe en terminal', 'Flux scriptables', 'Faible consommation de ressources', 'Intégration CI facile'],
    ['Запуск прямо в терминале', 'Сценарии автоматизации', 'Низкое потребление ресурсов', 'Лёгкая интеграция с CI'],
  ]],
];
const GEN_FEAT_LABEL = { en: 'Key features', ko: '기능 특징', ja: '機能特長', fr: 'Fonctionnalités', ru: 'Возможности' };
function genFeatureText(topicStr, lang) {
  const keys = String(topicStr || '').toLowerCase();
  const i = ['en', 'ko', 'ja', 'fr', 'ru'].indexOf(lang);
  if (i < 0) return '';
  for (const [re, langs] of GEN_FEAT) {
    if (re.test(keys)) return langs[i].slice(0, 4).join(lang === 'ja' ? '、' : lang === 'zh' ? '；' : '; ');
  }
  const fallback = [
    ['Source available for review', 'Local deployment supported', 'Community maintained', 'See project page'],
    ['소스 공개·검토 가능', '로컬 배포 지원', '커뮤니티 유지관리', '프로젝트 페이지 참고'],
    ['ソース公開・レビュー可能', 'ローカル導入対応', 'コミュニティ保守', 'プロジェクトページ参照'],
    ['Code source consultable', 'Déploiement local possible', 'Maintenu par la communauté', 'Voir la page du projet'],
    ['Исходный код доступен', 'Поддержка локального развёртывания', 'Поддерживается сообществом', 'См. страницу проекта'],
  ];
  return fallback[i].slice(0, 4).join(lang === 'ja' ? '、' : '; ');
}

const I18N_GEN = {
  en: {
    introFallback: 'Open source project',
    level: { low: 'low', mid: 'medium', high: 'high' },
    isLow: /Python|JavaScript|TypeScript/i, isHigh: /Rust|C\+\+/i,
    needDeploy: /self-hosted|database|devops|database/i,
    what: (n, l, d) => `${n} is an open-source project developed in ${l}${d ? ' — ' + d : ''}.`,
    who: (tp) => tp ? `Best for developers and teams interested in ${tp}.` : 'Best for developers and teams in related fields.',
    gate: (lv, dep) => `Learning curve: ${lv}${dep ? ', usually needs local deployment or self-hosting' : ', quick to get started'}.`,
    riskDefault: 'Check issue activity and recent commits.',
    riskWarn: 'Long inactivity / likely a resource collection — evaluate carefully.',
    riskLicense: 'No license declared — verify before commercial use.',
    labels: ['What it is', 'Best for', 'Learning curve', 'Risk notes'],
    detail: (n, l, tp, d, s) => `${n} is an open-source project developed in ${l}${tp ? ', in the ' + tp + ' domain' : ''}. ${d || ''} It has about ${s.toLocaleString('en-US')} stars on GitHub and suits learning, technical reference and secondary development.`,
  },
  ko: {
    introFallback: '오픈 소스 프로젝트',
    level: { low: '낮음', mid: '보통', high: '높음' },
    isLow: /Python|JavaScript|TypeScript/i, isHigh: /Rust|C\+\+/i,
    needDeploy: /self-hosted|database|devops/i,
    what: (n, l, d) => `${n} 은(는) ${l} 로 개발된 오픈 소스 프로젝트입니다${d ? ' — ' + d : ''}.`,
    who: (tp) => tp ? `${tp} 분야에 관심 있는 개발자와 팀에 적합합니다.` : '관련 분야의 개발자와 팀에 적합합니다.',
    gate: (lv, dep) => `학습 난이도: ${lv}${dep ? ', 로컬 배포나 자체 호스팅이 필요할 수 있습니다' : ', 빠르게 시작할 수 있습니다'}.`,
    riskDefault: '이슈 활동과 최근 커밋을 확인하세요.',
    riskWarn: '장기 미업데이트/자료 모음일 수 있으니 주의하세요.',
    riskLicense: '라이선스가 명시되지 않았습니다. 상업적 사용 전 확인하세요.',
    labels: ['소개', '추천 대상', '학습 난이도', '위험 요소'],
    detail: (n, l, tp, d, s) => `${n} 은(는) ${l} 로 개발된 오픈 소스 프로젝트이며${tp ? ' ' + tp + ' 분야에 속합니다' : ''}. ${d || ''} GitHub에서 약 ${s.toLocaleString('ko-KR')} 개의 스타를 받았으며 학습, 기술 참고, 2차 개발에 적합합니다.`,
  },
  ja: {
    introFallback: 'オープンソースプロジェクト',
    level: { low: '低い', mid: '普通', high: '高い' },
    isLow: /Python|JavaScript|TypeScript/i, isHigh: /Rust|C\+\+/i,
    needDeploy: /self-hosted|database|devops/i,
    what: (n, l, d) => `${n} は ${l} で開発されたオープンソースプロジェクトです${d ? ' — ' + d : ''}。`,
    who: (tp) => tp ? `${tp} 分野に関心のある開発者・チームに適しています。` : '関連分野の開発者・チームに適しています。',
    gate: (lv, dep) => `導入難易度: ${lv}${dep ? '、ローカル導入やセルフホストが必要な場合があります' : '、すぐに試せます'}。`,
    riskDefault: 'issue の活動と最近のコミットを確認してください。',
    riskWarn: '長期未更新/資料集の可能性があります。ご注意ください。',
    riskLicense: 'ライセンス未明記。商用前に確認してください。',
    labels: ['概要', '対象', '導入難易度', 'リスク'],
    detail: (n, l, tp, d, s) => `${n} は ${l} で開発されたオープンソースプロジェクトで${tp ? '、' + tp + ' 分野に属します' : ''}。${d || ''} GitHub で約 ${s.toLocaleString('ja-JP')} 個のスターを獲得しており、学習・技術参考・二次開発に適しています。`,
  },
  fr: {
    introFallback: 'Projet open source',
    level: { low: 'faible', mid: 'moyenne', high: 'élevée' },
    isLow: /Python|JavaScript|TypeScript/i, isHigh: /Rust|C\+\+/i,
    needDeploy: /self-hosted|database|devops/i,
    what: (n, l, d) => `${n} est un projet open source développé en ${l}${d ? ' — ' + d : ''}.`,
    who: (tp) => tp ? `Conçu pour les développeurs et équipes intéressés par ${tp}.` : 'Conçu pour les développeurs et équipes du domaine.',
    gate: (lv, dep) => `Courbe d’apprentissage : ${lv}${dep ? ', nécessite souvent un déploiement local' : ', prise en main rapide'}.`,
    riskDefault: 'Vérifiez l’activité des issues et les commits récents.',
    riskWarn: 'Inactivité prolongée / possible recueil de ressources — à évaluer.',
    riskLicense: 'Aucune licence déclarée — vérifiez avant usage commercial.',
    labels: ['Qu’est-ce que c’est', 'Pour qui', 'Courbe d’apprentissage', 'Risques'],
    detail: (n, l, tp, d, s) => `${n} est un projet open source développé en ${l}${tp ? ', dans le domaine ' + tp : ''}. ${d || ''} Il compte environ ${s.toLocaleString('fr-FR')} étoiles sur GitHub et convient à l’apprentissage et au développement secondaire.`,
  },
  ru: {
    introFallback: 'Проект с открытым кодом',
    level: { low: 'низкая', mid: 'средняя', high: 'высокая' },
    isLow: /Python|JavaScript|TypeScript/i, isHigh: /Rust|C\+\+/i,
    needDeploy: /self-hosted|database|devops/i,
    what: (n, l, d) => `${n} — проект с открытым кодом на ${l}${d ? ' — ' + d : ''}.`,
    who: (tp) => tp ? `Подходит разработчикам и командам, интересующимся: ${tp}.` : 'Подходит разработчикам и командам смежных областей.',
    gate: (lv, dep) => `Сложность освоения: ${lv}${dep ? ', обычно нужен локальный деплой' : ', быстрое знакомство'}.`,
    riskDefault: 'Проверьте активность issue и свежие коммиты.',
    riskWarn: 'Давно не обновлялся / возможна подборка материалов — оценивайте осторожно.',
    riskLicense: 'Лицензия не указана — проверьте перед коммерческим использованием.',
    labels: ['Что это', 'Для кого', 'Сложность освоения', 'Риски'],
    detail: (n, l, tp, d, s) => `${n} — проект с открытым кодом на ${l}${tp ? ' в области ' + tp : ''}. ${d || ''} На GitHub около ${s.toLocaleString('ru-RU')} звёзд; подходит для обучения и доработки.`,
  },
};

function parseAiZh(summary) {
  const s = String(summary || '');
  const icoOf = { '是什么': '📌', '功能特性': '⚙️', '适合谁': '🎯', '上手门槛': '🪜', '风险提示': '⚠️' };
  const re = /【(是什么|功能特性|适合谁|上手门槛|风险提示)】/g;
  const idxs = []; let m;
  while ((m = re.exec(s))) idxs.push({ label: m[1], index: m.index, end: m.index + m[0].length });
  if (!idxs.length) return s ? [{ ico: '🤖', label: '', content: s }] : [];
  return idxs.map((seg, i) => ({
    ico: icoOf[seg.label] || '🤖', label: seg.label,
    content: s.slice(seg.end, i + 1 < idxs.length ? idxs[i + 1].index : s.length).trim(),
  }));
}
/** 按当前语言返回条目的介绍/详情/解读分段；中文用精准原文，非中文即时生成。 */
function localizedText(it) {
  if (!it) return { intro: '', detail: '', aiParts: [] };
  if (curLang === 'zh') {
    const intro = it.intro || '';
    return { intro, detail: it.detail || intro, aiParts: parseAiZh(it.aiSummary || ('【是什么】' + intro)) };
  }
  // 软件工具库：列表走精简版（只有短 intro），详情点开时按需补全；
  // 未补全前用 intro 兜底，补全后 d.detail / d.aiParts 自然生效。
  const d = it.i18n && it.i18n[curLang];
  if (d && d.intro) {
    return { intro: d.intro, detail: d.detail || d.intro, aiParts: d.aiParts || [] };
  }
  const G = I18N_GEN[curLang] || I18N_GEN.en;
  const topics = (Array.isArray(it.topicsEn) && it.topicsEn.length) ? it.topicsEn.slice(0, 3)
    : (Array.isArray(it.topics) && it.topics.length) ? it.topics.slice(0, 3) : [];
  const topicStr = topics.join(', ');
  const lang = it.langEn || it.lang || 'various';
  const descEn = String(it.descEn || '').slice(0, 160);
  const stars = Number(it.stars) || 0;
  const h = it.health || {};
  const low = G.isLow.test(lang), high = G.isHigh.test(lang);
  const level = high ? G.level.high : low ? G.level.low : G.level.mid;
  const deploy = G.needDeploy.test(topics.join(' ') + ' ' + lang);
  const risk = (h.zombie || it.noise) ? G.riskWarn : (!it.license ? G.riskLicense : G.riskDefault);
  const featText = genFeatureText(topicStr, curLang);
  const featLabel = GEN_FEAT_LABEL[curLang] || 'Key features';
  const detailBase = G.detail(it.name || it.fullName || '', lang, topicStr, descEn, stars);
  return {
    intro: (descEn && !/[\u4e00-\u9fff]/.test(descEn)) ? descEn : G.introFallback,
    detail: detailBase + (featText ? featLabel + ': ' + featText + '.' : ''),
    aiParts: [
      { ico: '📌', label: G.labels[0], content: G.what(it.name || it.fullName || '', lang, descEn) },
      { ico: '⚙️', label: featLabel, content: featText || 'See project page for details.' },
      { ico: '🎯', label: G.labels[1], content: G.who(topicStr) },
      { ico: '🪜', label: G.labels[2], content: G.gate(level, deploy) },
      { ico: '⚠️', label: G.labels[3], content: risk },
    ],
  };
}
function renderAiParts(parts) {
  return (parts || []).map((p) => `<div class="ai-line"><span class="ai-ico">${p.ico}</span><span><b>【${esc(p.label)}】</b> ${esc(p.content)}</span></div>`).join('');
}

/* 下载中心补充文案：逐语种增量合并，不动上方主词典 */
Object.assign(I18N.zh, {
  dlCenter: '下载中心', dlCenterLead: '所有下载任务都在这里查看进度、暂停、重试或打开文件夹。',
  dlClearDone: '清除已完成', dlEmpty: '暂无下载任务', dlRetry: '重试',
  dlToastDone: '下载完成：{0}', dlToastFail: '下载失败：{0}', dlViewProgress: '点击查看进度',
});
Object.assign(I18N.en, {
  dlCenter: 'Downloads', dlCenterLead: 'Track progress, pause, retry or open folders for every download here.',
  dlClearDone: 'Clear finished', dlEmpty: 'No downloads yet', dlRetry: 'Retry',
  dlToastDone: 'Download complete: {0}', dlToastFail: 'Download failed: {0}', dlViewProgress: 'View progress',
});
Object.assign(I18N.ko, {
  dlCenter: '다운로드 센터', dlCenterLead: '모든 다운로드의 진행 상황 확인, 일시정지, 재시도, 폴더 열기를 여기서 합니다.',
  dlClearDone: '완료 항목 지우기', dlEmpty: '다운로드 작업 없음', dlRetry: '재시도',
  dlToastDone: '다운로드 완료: {0}', dlToastFail: '다운로드 실패: {0}', dlViewProgress: '진행 상황 보기',
});
Object.assign(I18N.ja, {
  dlCenter: 'ダウンロードセンター', dlCenterLead: 'すべてのダウンロードの進捗確認・一時停止・再試行・フォルダーを開くはここで行います。',
  dlClearDone: '完了を消去', dlEmpty: 'ダウンロードはありません', dlRetry: '再試行',
  dlToastDone: 'ダウンロード完了: {0}', dlToastFail: 'ダウンロード失敗: {0}', dlViewProgress: '進捗を見る',
});
Object.assign(I18N.fr, {
  dlCenter: 'Téléchargements', dlCenterLead: 'Suivez la progression, mettez en pause, réessayez ou ouvrez le dossier de chaque téléchargement ici.',
  dlClearDone: 'Effacer les terminés', dlEmpty: 'Aucun téléchargement', dlRetry: 'Réessayer',
  dlToastDone: 'Téléchargement terminé : {0}', dlToastFail: 'Échec du téléchargement : {0}', dlViewProgress: 'Voir la progression',
});
Object.assign(I18N.ru, {
  dlCenter: 'Загрузки', dlCenterLead: 'Здесь можно следить за прогрессом, приостанавливать, повторять и открывать папки всех загрузок.',
  dlClearDone: 'Очистить завершённые', dlEmpty: 'Загрузок пока нет', dlRetry: 'Повторить',
  dlToastDone: 'Загрузка завершена: {0}', dlToastFail: 'Ошибка загрузки: {0}', dlViewProgress: 'Смотреть прогресс',
});

/* 下载中心汇总条文案：逐语种增量合并 */
(function () {
  const S = {
    zh: ['进行中', '已完成', '总速度', '已下载'],
    en: ['Active', 'Finished', 'Speed', 'Downloaded'],
    ko: ['진행 중', '완료', '속도', '다운로드'],
    ja: ['進行中', '完了', '速度', 'ダウンロード'],
    fr: ['En cours', 'Terminés', 'Vitesse', 'Téléchargé'],
    ru: ['Активные', 'Завершено', 'Скорость', 'Загружено'],
  };
  for (const lang of LANGS) {
    const v = S[lang] || S.zh;
    Object.assign(I18N[lang], { dlSumActive: v[0], dlSumDone: v[1], dlSumSpeed: v[2], dlSumBytes: v[3] });
  }
})();

/* 取文案：支持 {0}{1} 占位符；缺失 key 回退中文 */
function t(key) {
  const dict = I18N[curLang] || I18N.zh;
  let v = dict[key];
  if (v == null) v = I18N.zh[key];
  if (v == null) return key;
  return v;
}
function tf(key, ...args) {
  let s = String(t(key));
  args.forEach((a, i) => { s = s.split('{' + i + '}').join(String(a)); });
  return s;
}
/* 分类等来自 API 的文案：按语种取 nameEn/descEn/nameKo/… 字段，缺失回退中文字段 */
const LANG_CAP = { zh: '', en: 'En', ko: 'Ko', ja: 'Ja', fr: 'Fr', ru: 'Ru' };
function localized(obj, base) {
  if (!obj || typeof obj !== 'object') return '';
  const cap = LANG_CAP[curLang] || '';
  const v = obj[base + cap];
  return (typeof v === 'string' && v.trim()) ? v : (obj[base] || '');
}
function applyI18n() {
  document.documentElement.lang = LANG_HTML[curLang] || curLang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (!k) return;
    // 产品链接：翻译后保留外链箭头，避免切语言时 ↗ 被吞掉
    if (el.classList.contains('prod-link')) el.textContent = t(k) + ' ↗';
    else el.textContent = t(k);
  });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    const k = el.getAttribute('data-i18n-ph');
    if (k) el.placeholder = t(k);
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const k = el.getAttribute('data-i18n-title');
    if (k) el.title = t(k);
  });
  const sel = $('langSelect'); if (sel) sel.value = curLang;
}
function setLang(lang) {
  curLang = LANGS.indexOf(lang) >= 0 ? lang : 'zh';
  try { localStorage.setItem(LANG_KEY, curLang); } catch {}
  applyI18n();
  applyTheme();
  if (DATA) {
    populateAll();
    renderCats();   // 分类名来自 API 的 nameEn/descEn 等字段，切语言需重渲染
    renderBoard();
    applySync(DATA);
    const n = (DATA.newArrivals || []).length;
    if ($('sideNewDesc')) $('sideNewDesc').textContent = n ? tf('newDescCount', n) : t('dailyNewDesc');
  }
  if (!$('modal').hidden && lastDetailItem) openDetail(lastDetailItem);
  if (!$('compareModal').hidden) openCompareModal();
}

/* 交互状态 */
let langFilter = '';          // 语言筛选
let licenseFilter = '';       // 许可证筛选
let updateFilter = '';        // 更新时间筛选（7/30/90）
let topicFilter = '';         // 领域标签筛选
let hideNoise = false;        // 隐藏噪音
let favOnly = false;          // 只看收藏
let readLaterOnly = false;    // 只看稍后读（level 1/2）
let gridMode = false;         // 网格视图
let darkMode = false;         // 暗色模式
let watched = [];             // 关注上榜提醒
let notified = [];            // 已提示
let compareList = [];         // 对比栏（最多 2 个，存项目对象副本）
let curViewList = [];         // 当前渲染列表（供键盘/委托使用）
let selectedIndex = -1;       // 键盘选中行
let lastNoiseHidden = 0;      // 当前视图中噪音项目数

/* ---------------- 收藏：三级标注 ---------------- */
function loadFavs() {
  let obj = {};
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) { const p = JSON.parse(raw); if (p && typeof p === 'object' && !Array.isArray(p)) obj = p; }
  } catch {}
  if (!Object.keys(obj).length) {
    // 迁移旧版数组：全部视作 level=2（可收藏）
    try {
      const old = JSON.parse(localStorage.getItem(OLD_FAV_KEY) || '[]');
      if (Array.isArray(old)) old.forEach((k) => { if (k) obj[String(k)] = 2; });
    } catch {}
  }
  return obj;
}
let favMap = loadFavs();
function saveFavs() {
  try { localStorage.setItem(FAV_KEY, JSON.stringify(favMap)); } catch {}
  // 兼容旧版验证：同步维护 v1 数组（所有已标注项）
  try {
    const arr = Object.keys(favMap).filter((k) => Number(favMap[k]) > 0);
    localStorage.setItem(OLD_FAV_KEY, JSON.stringify(arr));
  } catch {}
}
function itemKey(it) { return String((it && (it.fullName || it.id)) || ''); }
function getFavLevel(it) { return Number(favMap[itemKey(it)]) || 0; }
function isFav(it) { return getFavLevel(it) > 0; }
function cycleFav(it) {
  const k = itemKey(it); if (!k) return;
  let lv = getFavLevel(it);
  lv = lv >= 3 ? 0 : lv + 1; // 无 → 1 ⭐ → 2 💎 → 3 👀 → 无
  if (lv === 0) delete favMap[k]; else favMap[k] = lv;
  saveFavs(); updateFavCount(); renderBoard();
}
function favIcon(lv) { return lv === 1 ? '⭐' : lv === 2 ? '💎' : lv === 3 ? '👀' : '☆'; }
function favTitle(lv) {
  const arr = I18N[curLang].favTitles || I18N.zh.favTitles;
  return arr[lv] || arr[3];
}
function updateFavCount() {
  if ($('favCount')) $('favCount').textContent = Object.keys(favMap).filter((k) => Number(favMap[k]) > 0).length;
}

/* ---------------- 关注 / 上榜提醒 ---------------- */
function loadWatched() { try { const a = JSON.parse(localStorage.getItem(WATCH_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
function loadNotified() { try { const a = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
function isWatched(it) { return watched.indexOf(itemKey(it)) >= 0; }
function toggleWatch(it) {
  const k = itemKey(it); if (!k) return;
  const i = watched.indexOf(k);
  if (i >= 0) watched.splice(i, 1); else watched.push(k);
  try { localStorage.setItem(WATCH_KEY, JSON.stringify(watched)); } catch {}
  // 用户手势内请求通知权限；拒绝/不支持均静默降级
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    try { Notification.requestPermission(); } catch {}
  }
  renderBoard();
}
function showBanner(msg) {
  const b = $('notifBanner'); if (!b) return;
  b.textContent = msg; b.hidden = false;
  clearTimeout(b._t);
  b._t = setTimeout(() => { b.hidden = true; }, 6000);
}
function fireAlert(msg) {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(t('appName'), { body: msg });
    } else {
      showBanner(msg);
    }
  } catch { showBanner(msg); }
}
function checkOnboardAlerts() {
  const today = (DATA && DATA.onboardedToday) || [];
  if (!today.length || !watched.length) return;
  const watchSet = new Set(watched);
  let changed = false;
  for (const k of today) {
    const key = String(k || '');
    if (watchSet.has(key) && notified.indexOf(key) < 0) {
      notified.push(key); changed = true;
      const label = key.split('/').pop() || key;
      fireAlert(tf('notifOnboard', label));
    }
  }
  if (changed) { try { localStorage.setItem(NOTIFIED_KEY, JSON.stringify(notified)); } catch {} }
}

/* ---------------- 工具函数 ---------------- */
function fmt(n) {
  n = Number(n) || 0;
  const yi = t('numYi'), wan = t('numWan');
  if (n >= 100000000) return (n / 100000000).toFixed(1) + yi;
  if (n >= 10000) return (n / 10000).toFixed(1) + wan;
  const loc = LANG_HTML[curLang] || 'zh-CN';
  try { return n.toLocaleString(loc); } catch { return String(n); }
}
function noiseText(r) {
  if (curLang === 'zh') return r;
  const m = {
    '已归档': 'noiseArchived', '资源合集': 'noiseCollection', '低复刻比疑似刷星': 'noiseForkRatio',
    '长期未更新': 'noiseZombie', '泛教程合集': 'noiseTutorial',
  };
  return m[r] ? t(m[r]) : r;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/** 按当前语言显示条目名称：工具库优先用 nameI18n，其余条目沿用 cnName/name。 */
function displayName(it) {
  if (!it) return '';
  const n = it.nameI18n || {};
  if (curLang === 'zh') return it.cnName || n.zh || it.name || '';
  if (curLang === 'en') return n.en || it.name || it.cnName || '';
  return n[curLang] || it.name || it.cnName || '';
}
function signed(n) { n = Number(n) || 0; return (n > 0 ? '+' : '') + fmt(n); }
function fmtToday(it) { const r = (Number(it.starsToday) || 0) + (Number(it.delta) || 0); return r > 0 ? '+' + fmt(r) : '—'; }
function fileDate() { return new Date().toISOString().slice(0, 10); }
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function setSync(cls, text) {
  const box = $('syncBox');
  box.className = 'sync-box ' + (cls || '');
  $('syncText').textContent = text;
}
async function api(url, opts) {
  // 8 秒硬超时：服务端异常时不让界面无限转圈
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 30000) : null;
  try {
    const r = await fetch(url, Object.assign({}, opts || {}, ctl ? { signal: ctl.signal } : {}));
    return await r.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* ---------------- 全量项目集合（去重） ---------------- */
function allItems() {
  const arr = [], seen = new Set();
  if (!DATA || !DATA.boards) return arr;
  const push = (it) => { const k = itemKey(it); if (k && !seen.has(k)) { seen.add(k); arr.push(it); } };
  for (const cat of DATA.categories || []) {
    const b = DATA.boards[cat.id] || {};
    for (const k of ALL_BOARDS) for (const it of (b[k] || [])) push(it);
  }
  for (const it of (DATA.newArrivals || [])) push(it);
  return arr;
}

/* ---------------- 渲染分类侧栏 ---------------- */
/* 分类高亮只在「分类榜单」模式显示；新上架是全站聚合，开发者榜/搜索也不属于分类 */
function categoryActive(c) {
  return c.id === curCat && curBoard !== 'new' && !devMode && !searchQuery;
}
/* 新上架 tab 与分类高亮是否显示：new 模式下不显示分类高亮（新上架是全站聚合） */
function browsingCats() { return !devMode && !searchQuery && curBoard !== 'new'; }
function renderCats() {
  if (!DATA || !DATA.categories) return;
  const allItem = `<div class="cat-item cat-all ${categoryActive({ id: '__all__' }) ? 'active' : ''}" data-cat="__all__" title="${esc(t('allBoardDesc'))}">
      <span class="ci">🌐</span>
      <span class="cn">${esc(t('allBoard'))}</span>
    </div>`;
  $('catList').innerHTML = allItem + DATA.categories.map((c) => `
    <div class="cat-item ${categoryActive(c) ? 'active' : ''}" data-cat="${c.id}" title="${esc(localized(c, 'desc'))}">
      <span class="ci">${c.icon || '•'}</span>
      <span class="cn">${esc(localized(c, 'name'))}</span>
    </div>`).join('');
  $('catList').querySelectorAll('.cat-item').forEach((el) => {
    el.addEventListener('click', () => selectCategory(el.dataset.cat));
  });
}
/* 选分类：保留当前榜单 tab；new 是全站聚合，选分类时回到该分类的星标榜 */
function selectCategory(id) {
  renderLimit = 100;
  curCat = id;
  devMode = false;
  if (curBoard === 'new') curBoard = 'stars';
  renderCats();
  renderBoard();
}
/* 切榜单：只改 curBoard，保留 curCat；UI 高亮由 renderBoard 统一同步 */
function setBoard(board) {
  renderLimit = 100;
  devMode = false;
  curBoard = board;
  renderBoard();
}

/* ---------------- 填充各筛选下拉 ---------------- */
function populateLangs() {
  if (!DATA || !$('langFilter')) return;
  const map = new Map();
  for (const it of allItems()) {
    const raw = it.lang || '';
    if (!raw) continue;
    // 非中文态优先展示 GitHub 返回的英文语言名，value 仍用原值保证筛选可用
    let shown = (curLang !== 'zh' && it.langEn && it.langEn !== raw) ? it.langEn : raw;
    if (curLang !== 'zh' && /[\u4e00-\u9fff]/.test(shown)) shown = t('multiLang');
    if (!map.has(raw)) map.set(raw, shown);
  }
  const langs = Array.from(map.entries()).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  const sel = $('langFilter');
  sel.innerHTML = '<option value="">' + t('allLang') + '</option>' + langs.map(([v, shown]) =>
    `<option value="${esc(v)}"${v === langFilter ? ' selected' : ''}>${esc(shown)}</option>`).join('');
}
function populateLicenses() {
  if (!DATA || !$('licenseFilter')) return;
  const set = new Set();
  for (const it of allItems()) set.add(it.license || t('unmarked'));
  const licenses = Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const sel = $('licenseFilter');
  sel.innerHTML = '<option value="">' + t('allLicense') + '</option>' + licenses.map((l) =>
    `<option value="${esc(l)}"${l === licenseFilter ? ' selected' : ''}>${esc(l)}</option>`).join('');
}
function populateTopics() {
  if (!DATA || !$('topicFilter')) return;
  const map = new Map();
  for (const it of allItems()) {
    const raws = Array.isArray(it.topics) ? it.topics : [];
    const ens = Array.isArray(it.topicsEn) ? it.topicsEn : [];
    raws.forEach((raw, i) => {
      if (!raw || map.has(raw)) return;
      map.set(raw, (curLang !== 'zh' && ens[i]) ? ens[i] : raw);
    });
  }
  const topics = Array.from(map.entries()).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  const sel = $('topicFilter');
  sel.innerHTML = '<option value="">' + t('allTopic') + '</option>' + topics.map(([v, shown]) =>
    `<option value="${esc(v)}"${v === topicFilter ? ' selected' : ''}>${esc(shown)}</option>`).join('');
}
function populateAll() { populateLangs(); populateLicenses(); populateTopics(); }

const BOARD_SORTERS = {
  stars: (a, b) => (Number(b.stars) || 0) - (Number(a.stars) || 0),
  downloads: (a, b) => (Number(b.downloads) || 0) - (Number(a.downloads) || 0) || (Number(b.stars) || 0) - (Number(a.stars) || 0),
  rising: (a, b) => ((Number(b.starsToday) || 0) + (Number(b.delta) || 0)) - ((Number(a.starsToday) || 0) + (Number(a.delta) || 0)) || (Number(b.stars) || 0) - (Number(a.stars) || 0),
  week: (a, b) => (Number(b.delta7) || 0) - (Number(a.delta7) || 0) || (Number(b.stars) || 0) - (Number(a.stars) || 0),
  month: (a, b) => (Number(b.delta30) || 0) - (Number(a.delta30) || 0) || (Number(b.stars) || 0) - (Number(a.stars) || 0),
  velocity: (a, b) => (Number(b.velocity) || 0) - (Number(a.velocity) || 0) || (Number(b.stars) || 0) - (Number(a.stars) || 0),
};
/* 兼容瘦身接口：后端每分类只下发 stars 全量条目，其余榜单在本地按字段重排 */
function boardList(catId, board) {
  const b = (DATA.boards[catId] || {});
  if (b[board] && b[board].length) return b[board];
  const base = b.stars || [];
  if (board === 'stars') return base;
  return base.slice().sort(BOARD_SORTERS[board] || BOARD_SORTERS.stars);
}
const SELF_KEYS = ['孔爱', '观测站', 'kongai', 'observatory', 'kongshipinpai', 'ai观测站', '孔爱观测站'];
function selfMatches(q) {
  const s = String(q || '').toLowerCase();
  if (!s) return false;
  return SELF_KEYS.some((k) => s.indexOf(k) >= 0 || (s.length >= 2 && k.indexOf(s) >= 0));
}
function selfEntry() {
  return {
    id: 'self', fullName: 'kongshipinpai/kongai-trending',
    name: 'AI Find', cnName: '孔爱-AI观测站',
    intro: t('selfIntro'), detail: t('selfDetail'),
    descEn: 'AI Find — open-source project decision workbench by KongAI.',
    aiSummary: t('selfAi'),
    lang: 'JavaScript', langEn: 'JavaScript', license: 'KNCL',
    topics: ['排行榜', '桌面应用', '开源'], topicsEn: ['leaderboard', 'desktop', 'open-source'],
    stars: 0, forks: 0, issues: 0, delta7: 0, delta30: 0, delta90: 0,
    url: 'https://github.com/kongshipinpai/kongai-trending',
    homepage: 'https://kongai.kongshi.vip',
    _self: true, _catName: t('selfLabel'),
  };
}
/* ---------------- 收集当前视图数据源：搜索 > 新上架 > 普通分类榜单 ---------------- */
function collectList() {
  if (!DATA || !DATA.boards) return { list: [], title: '—', desc: '' };
  // 搜索模式：全站跨分类、跨榜单去重匹配
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    const seen = new Set();
    const list = [];
    if (selfMatches(q)) list.push(selfEntry());
    const match = (it, catName) => {
      const key = itemKey(it).toLowerCase();
      if (seen.has(key)) return;
      const hay = [it.cnName, it.name, it.fullName, it.intro, it.detail, it.lang,
        (it.topics || []).join(' '), (it.desc || ''), (it._search || '')].join(' ').toLowerCase();
      if (hay.indexOf(q) >= 0) {
        seen.add(key); const c = Object.assign({}, it); c._catName = catName; list.push(c);
      }
    };
    for (const cat of DATA.categories || []) {
      const b = DATA.boards[cat.id] || {};
      for (const k of ALL_BOARDS) for (const it of (b[k] || [])) match(it, localized(cat, 'name'));
    }
    for (const it of (DATA.newArrivals || [])) match(it, t('tab_new'));
    return { list, title: t('searchResult'), desc: '“' + searchQuery + '” · ' + tf('searchDesc', list.length) };
  }
  // 开发者榜模式：Top20 开发者（按贡献数），字段映射 name=login, stars=contributions
  if (devMode) {
    const devs = (DATA.developers || []).slice(0, 20);
    const list = devs.map((d) => {
      const repos = Array.isArray(d.repos) ? d.repos.filter(Boolean).slice(0, 3) : [];
      const days = d.lastUpdateDays == null ? null : Number(d.lastUpdateDays);
      const known = days != null && Number.isFinite(days);
      return {
        fullName: 'dev:' + (d.login || ''), cnName: d.login || '', name: d.login || '',
        stars: Number(d.contributions) || 0, url: d.html_url || '',
        // 更新时间筛选复用 health.lastUpdateDays；null 视作未知，不参与过滤
        health: known ? { lastUpdateDays: days } : null,
        lastUpdateDays: known ? days : null,
        latestUpdate: typeof d.latestUpdate === 'string' ? d.latestUpdate : '',
        _unknownUpdate: !known,
        intro: tf('contributions') + ' · ' + (Number(d.contributions) || 0) +
          (repos.length ? ' · ' + repos.join(' / ') : '') +
          ' · ' + (known ? tf('lastUpdateDays', days) : t('unknown')),
      };
    });
    return { list, title: t('devBoardTitle'), desc: t('devDesc') };
  }
  // 新上架模式：全站聚合，展示全部条目，可按时间/星标排序
  if (curBoard === 'new') {
    const list = (DATA.newArrivals || []).slice();
    if (newSort === 'stars') list.sort((a, b) => (Number(b.stars) || 0) - (Number(a.stars) || 0));
    else list.sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')));
    const base = DATA.newSince ? tf('newDescSince', DATA.newSince) : t('newDescDefault');
    return {
      list, title: t('newBoard'),
      desc: base + ' · ' + t('newAggregate') + ' · ' + (newSort === 'stars' ? t('sortByStars') : t('sortByTime')),
    };
  }
  if (curCat === '__all__') {
    return { list: boardList('__all__', curBoard), title: t('allBoard'), desc: t('allBoardDesc') };
  }
  const cat = (DATA.categories || []).find((c) => c.id === curCat) || DATA.categories[0];
  return {
    list: boardList(curCat, curBoard),
    title: cat ? localized(cat, 'name') : '—',
    desc: cat ? localized(cat, 'desc') : '',
  };
}

/* ---------------- 多维筛选 ---------------- */
function applyFilters(view) {
  let list = view.list;
  const noiseAll = list.filter((it) => it.noise === true).length;
  if (hideNoise) list = list.filter((it) => it.noise !== true);
  lastNoiseHidden = hideNoise ? noiseAll : noiseAll; // 始终显示当前视图噪音数量
  if (readLaterOnly) list = list.filter((it) => { const lv = getFavLevel(it); return lv === 1 || lv === 2; });
  if (langFilter) list = list.filter((it) => it.lang === langFilter);
  if (licenseFilter) list = list.filter((it) => (it.license || t('unmarked')) === licenseFilter);
  if (updateFilter) {
    const days = Number(updateFilter);
    list = list.filter((it) => {
      // 开发者榜中 lastUpdateDays 为 null 的「未知」项不参与筛选，保留显示
      if (it && it._unknownUpdate) return true;
      const h = it && it.health;
      if (!h || !Number.isFinite(Number(h.lastUpdateDays))) return false;
      return Number(h.lastUpdateDays) <= days;
    });
  }
  if (topicFilter) list = list.filter((it) => (it.topics || []).indexOf(topicFilter) >= 0);
  if (favOnly) list = list.filter((it) => isFav(it));
  return Object.assign({}, view, { list });
}

/* ---------------- SVG Sparkline ---------------- */
function sparklineSVG(it, w, h, detail) {
  const hist = (it && it.history) || [];
  if (!Array.isArray(hist) || hist.length < 2) return '';
  const vals = hist.map((p) => Number(p && p.s) || 0);
  const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
  const span = (max - min) || 1;
  const pad = detail ? 6 : 2;
  const pts = vals.map((v, i) => {
    const x = pad + (i * (w - 2 * pad) / (vals.length - 1));
    const y = h - pad - ((v - min) / span) * (h - 2 * pad);
    return [x, y];
  });
  const line = pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const area = 'M ' + pts[0][0].toFixed(1) + ' ' + (h - pad) + ' L ' +
    pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L ') +
    ' L ' + pts[pts.length - 1][0].toFixed(1) + ' ' + (h - pad) + ' Z';
  const gid = 'sg_' + itemKey(it).replace(/[^a-zA-Z0-9]/g, '_') + '_' + (detail ? 'd' : 'm');
  return `<svg class="${detail ? 'spark-detail' : 'spark-mini'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3e9be8" stop-opacity=".45"/><stop offset="100%" stop-color="#f28cc0" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#${gid})"/>
    <polyline points="${line}" fill="none" stroke="#3e9be8" stroke-width="${detail ? 2 : 1.5}" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
}
function detailSparkBlock(it) {
  const hist = (it && it.history) || [];
  const d90 = Number(it.delta90) || 0;
  const d90Line = `<div class="spark-cap"><span>${t('d90')} ${d90 > 0 ? '+' : ''}${fmt(d90)} ★</span></div>`;
  if (!Array.isArray(hist) || hist.length < 2) {
    return '<div class="spark-wrap"><div class="spark-cap">' + t('noHistory') + '</div>' + d90Line + '</div>';
  }
  const start = hist[0], end = hist[hist.length - 1];
  const d7 = Number(it.delta7) || 0;
  return `<div class="spark-wrap">
    <div class="spark-cap"><span>${esc(start.d || '')} · ${fmt(start.s)} ★</span><span>${esc(end.d || '')} · ${fmt(end.s)} ★</span></div>
    ${sparklineSVG(it, 300, 60, true)}
    <div class="spark-cap"><span>${t('dWeek')} ${d7 > 0 ? '+' : ''}${fmt(d7)} ★</span><span>${tf('snapshots', hist.length)}</span></div>
    ${d90Line}
  </div>`;
}

/* ---------------- 中文解读 ---------------- */
function renderAiSummary(summary) {
  const s = String(summary || '');
  if (!s) return '<div class="ai-line"><span class="ai-ico">📝</span><span>' + t('noAi') + '</span></div>';
  const icoOf = { '是什么': '📌', '功能特性': '⚙️', '适合谁': '🎯', '上手门槛': '🪜', '风险提示': '⚠️' };
  const re = /【(是什么|功能特性|适合谁|上手门槛|风险提示)】/g;
  const idxs = []; let m;
  while ((m = re.exec(s))) idxs.push({ label: m[1], index: m.index, end: m.index + m[0].length });
  if (!idxs.length) return `<div class="ai-line"><span class="ai-ico">🤖</span><span>${esc(s)}</span></div>`;
  return idxs.map((seg, i) => {
    const content = s.slice(seg.end, i + 1 < idxs.length ? idxs[i + 1].index : s.length).trim();
    return `<div class="ai-line"><span class="ai-ico">${icoOf[seg.label] || '🤖'}</span><span><b>【${esc(seg.label)}】</b> ${esc(content)}</span></div>`;
  }).join('');
}

/* ---------------- 渲染榜单 ---------------- */
let renderLimit = 100;
const RENDER_STEP = 100;
function renderBoard() {
  if (!DATA || !DATA.boards) return;
  const view = applyFilters(collectList());
  const list = view.list;
  const shown = list.slice(0, renderLimit);
  curViewList = list;
  selectedIndex = -1;
  $('boardTitle').textContent = view.title;
  $('boardDesc').textContent = view.desc;
  const unit = t('unitCount');
  $('statCount').textContent = list.length + (unit ? ' ' + unit : '');
  $('statTop').textContent = list.length ? fmt(list[0].stars) + ' ★' : '—';
  $('statTime').textContent = DATA.updatedAt || '—';
  const tabNew = $('tabNew'); if (tabNew) tabNew.hidden = !!searchQuery || devMode;
  const nsBox = $('newSortBox');
  if (nsBox) {
    const showSort = curBoard === 'new' && !searchQuery && !devMode;
    nsBox.hidden = !showSort;
    if (showSort) nsBox.querySelectorAll('.ns-btn').forEach((b) => b.classList.toggle('active', b.dataset.newSort === newSort));
  }
  // 单一数据源：所有高亮从 curBoard/curCat/devMode/searchQuery 同步，杜绝来回切换不同步
  const browsing = !devMode && !searchQuery;
  $('tabs').querySelectorAll('.tab').forEach((x) => {
    x.classList.toggle('active', browsing && x.dataset.board === curBoard);
  });
  if ($('sideNew')) $('sideNew').classList.toggle('active', browsing && curBoard === 'new');
  if ($('devEntry')) $('devEntry').classList.toggle('active', devMode);
  $('catList').querySelectorAll('.cat-item').forEach((el) => {
    el.classList.toggle('active', browsing && curBoard !== 'new' && el.dataset.cat === curCat);
  });
  const nc = $('noiseCount'); if (nc) nc.textContent = lastNoiseHidden;
  $('rankList').classList.toggle('grid', gridMode);
  const viewBtn = $('viewBtn'); if (viewBtn) viewBtn.innerHTML = gridMode
    ? '▦ <span data-i18n="gridView">' + t('gridView') + '</span>'
    : '☰ <span data-i18n="listView">' + t('listView') + '</span>';
  const rlBtn = $('readLaterBtn'); if (rlBtn) rlBtn.classList.toggle('active', readLaterOnly);
  const noiseChk = $('noiseChk'); if (noiseChk) noiseChk.checked = hideNoise;

  if (!list.length) {
    const msg = devMode ? t('devEmpty') : searchQuery ? t('emptySearch') :
      (readLaterOnly ? t('emptyReadLater') :
      (curBoard === 'new' ? t('emptyNew') : t('emptyBoard')));
    $('rankList').innerHTML = '<div class="empty">' + esc(msg) + '</div>';
    return;
  }
  $('rankList').innerHTML = shown.map((it, i) => {
    const rise = (Number(it.starsToday) || 0) + (Number(it.delta) || 0);
    let metric;
    if ((curBoard === 'week' || curBoard === 'month' || curBoard === 'velocity') && !searchQuery) {
      const raw = curBoard === 'week' ? (Number(it.delta7) || 0)
        : curBoard === 'month' ? (Number(it.delta30) || 0) : (Number(it.velocity) || 0);
      const label = curBoard === 'velocity' ? t('growthRate') : (curBoard === 'week' ? t('growthWeek') : t('growthMonth'));
      const val = curBoard === 'velocity' ? ((raw > 0 ? '+' : '') + Number(raw).toFixed(1) + '%') : signed(raw);
      metric = `<div class="metric"><span class="mk">${label}</span><span class="mv ${raw > 0 ? 'up' : ''}">${val}</span></div>`;
    } else if (curBoard === 'downloads' && !searchQuery) {
      const tag = it.downloadsEstimated ? '<span class="est">' + t('estimated') + '</span>' : '';
      metric = `<div class="metric"><span class="mk">${t('downloadsHeat')}${tag}</span><span class="mv">${fmt(it.downloads)}</span></div>`;
    } else if (curBoard === 'new' && !searchQuery) {
      metric = `<div class="metric"><span class="mk">${t('created')}</span><span class="mv" style="font-size:12px">${esc((it.created || '').slice(0, 10) || '—')}</span></div>`;
    } else {
      const tag = it.risingEstimated ? '<span class="est">' + t('estimated') + '</span>' : '';
      metric = `<div class="metric"><span class="mk">${t('todayNew')}${tag}</span><span class="mv ${rise > 0 ? 'up' : ''}">${rise > 0 ? '+' + fmt(rise) : '—'}</span></div>`;
    }
    const tags = (curLang === 'zh' ? (it.topics || []) : ((it.topicsEn && it.topicsEn.length ? it.topicsEn : it.topics) || [])).slice(0, 2).map((tp) => `<span class="tag">${esc(tp)}</span>`).join('');
    const langVal = (curLang === 'zh') ? (it.lang || it.langEn || '')
    : (it.langEn || (it.lang && !/[\u4e00-\u9fff]/.test(it.lang) ? it.lang : ''));
  const langTag = langVal ? `<span class="tag pink">${esc(langVal || t('multiLang'))}</span>` : '';
    const catTag = it._catName ? `<span class="hit-cat">${esc(it._catName)}</span>` : '';
    const ageTag = (curBoard === 'new' && !searchQuery && Number.isFinite(it.ageDays))
      ? `<span class="age-tag">${tf('ageTag', it.ageDays)}</span>` : '';
    const noiseTag = (it.noiseReasons && it.noiseReasons.length)
      ? `<span class="noise-tag" title="${esc(it.noiseReasons.map(noiseText).join(' / '))}">⚠ ${esc(noiseText(it.noiseReasons[0]))}</span>` : '';
    const vel = Number(it.velocity) || 0;
    const velBadge = (curBoard === 'velocity' && !searchQuery && vel !== 0)
      ? `<span class="vel-badge">${vel > 0 ? '+' : ''}${vel.toFixed(1)}%</span>` : '';
    // 社区分小徽章（后端字段未到时优雅降级）
    const comm = it.community && typeof it.community === 'object' ? it.community : null;
    const cs = comm && comm.communityScore != null && Number.isFinite(Number(comm.communityScore))
      ? Number(comm.communityScore) : null;
    const commBadge = cs != null
      ? `<span class="comm-badge" title="${esc(t('communityScore'))}">${esc(t('commScoreShort'))} ${cs}</span>` : '';
    const lv = getFavLevel(it);
    const spark = sparklineSVG(it, 60, 20, false);
    const inCmp = compareList.some((x) => itemKey(x) === itemKey(it));
    return `<div class="rank-item" data-idx="${i}">
      <div class="rank-no">${i + 1}</div>
      <div class="rank-main">
        <div class="rank-name">${esc(displayName(it))}${(curLang === 'zh' && it.cnName && it.name && it.cnName.toLowerCase() !== String(it.name).toLowerCase()) ? `<span class="tiny">${esc(it.name)}</span>` : ''}${curLang !== 'zh' && it.cnName && it.name && it.cnName.toLowerCase() !== String(it.name).toLowerCase() ? '' : ''}${catTag}${ageTag}${noiseTag}${velBadge}${commBadge}</div>
        <div class="rank-intro">${esc(localizedText(it).intro)}</div>
        <div class="rank-tags">${langTag}${tags}</div>
      </div>
      <div class="rank-metrics">
        <div class="metric"><span class="mk">${t('totalStars')}</span><span class="mv">${fmt(it.stars)}</span></div>
        ${metric}
      </div>
      <div class="rank-actions">
        ${spark ? `<span class="spark-holder" title="${esc(t('sparkTitle'))}">${spark}</span>` : ''}
        <span class="fav-star lv${lv} ${lv ? 'on' : ''}" data-act="fav" title="${esc(favTitle(lv))}">${favIcon(lv)}</span>
        <span class="watch-btn ${isWatched(it) ? 'on' : ''}" data-act="watch" title="${esc(isWatched(it) ? t('watchOff') : t('watchOn'))}">${isWatched(it) ? t('actWatched') : t('actWatch')}</span>
        <span class="compare-btn ${inCmp ? 'on' : ''}" data-act="compare" title="${esc(inCmp ? t('compareRemove') : t('compareAdd'))}">${t('actCompare')}</span>
        <span class="dl-mini" data-act="download" title="${esc(t('fastDownload'))}">${t('actDownload')}</span>
      </div>
    </div>`;
  }).join('') + (list.length > shown.length
    ? `<div class="load-more" id="loadMore">${esc(tf('loadMore', list.length - shown.length))}</div>` : '');

  // 事件委托：避免每次渲染重复绑定
  $('rankList').onclick = (e) => {
    if (e.target.closest('#loadMore')) { renderLimit += RENDER_STEP; renderBoard(); return; }
    const el = e.target.closest('.rank-item');
    if (!el) return;
    if (devMode) return; // 开发者榜条目不进入项目详情
    const it = curViewList[Number(el.dataset.idx)];
    if (!it) return;
    const act = e.target.getAttribute('data-act');
    if (act === 'fav') { cycleFav(it); return; }
    if (act === 'watch') { toggleWatch(it); return; }
    if (act === 'compare') { toggleCompare(it); return; }
    if (act === 'download') { quickDownload(it, e.target); return; }
    selectedIndex = Number(el.dataset.idx);
    document.querySelectorAll('#rankList .rank-item').forEach((x) => x.classList.remove('selected'));
    el.classList.add('selected');
    openDetail(it);
  };
}

/* 查找项目（兼容 id / fullName） */
function findItem(id) { return allItems().find((x) => String(x.id) === String(id) || itemKey(x) === String(id)) || null; }
function findInView(id) {
  if (!DATA) return null;
  return curViewList.find((x) => String(x.id) === String(id) || itemKey(x) === String(id)) || findItem(id);
}

/* ---------------- 详情弹层 ---------------- */
/* 社区评价：后端 it.community 未到时静默不渲染 */
function communityBlock(c) {
  // 后端未抓到时为 {}：整体不渲染，避免出现空区块
  if (!c || typeof c !== 'object' || Array.isArray(c) || !Object.keys(c).length) return '';
  const score = Number(c.communityScore);
  const hasScore = c.communityScore != null && Number.isFinite(score);
  const pct = hasScore ? Math.max(0, Math.min(100, score <= 1 ? score * 100 : score)) : 0;
  const scoreHtml = hasScore ? `
    <div class="comm-score">
      <div class="comm-score-top"><span>${t('communityScore')}</span><b>${score}</b></div>
      <div class="comm-bar"><i style="width:${pct}%"></i></div>
    </div>` : '';
  const cells = [
    ['watchers', c.watchers], ['networkForks', c.networkForks],
    ['openIssues', c.openIssues], ['weeklyDownloads', c.weeklyDownloads],
  ].filter((pair) => pair[1] != null && Number.isFinite(Number(pair[1])))
    .map((pair) => `<div class="dcell"><div class="dk">${t(pair[0])}</div><div class="dv">${fmt(pair[1])}</div></div>`).join('');
  const alts = Array.isArray(c.alternatives) ? c.alternatives.filter(Boolean) : [];
  const altHtml = alts.length
    ? `<div class="rank-tags">${alts.map((a) => `<span class="tag">${esc(a && a.name ? a.name : a)}</span>`).join('')}</div>`
    : `<div class="comm-none">${t('noAlternatives')}</div>`;
  return `<div class="detail-section"><h3>${t('community')}</h3>
    ${scoreHtml}
    ${cells ? `<div class="detail-grid">${cells}</div>` : ''}
    <div class="ac-sub">${t('alternatives')}</div>
    ${altHtml}
  </div>`;
}
/* 核心贡献者：Top3 头像 / 名字 / 贡献数 */
function contributorsBlock(list) {
  if (!Array.isArray(list) || !list.length) return '';
  return `<div class="detail-section"><h3>${t('contributors')}</h3>
    <div class="contrib-list">
      ${list.slice(0, 3).map((c) => {
        const login = String((c && (c.login || c.name)) || '');
        const avatar = c && (c.avatar_url || c.avatarUrl) ? String(c.avatar_url || c.avatarUrl) : '';
        const n = Number(c && c.contributions) || 0;
        const url = c && c.html_url ? String(c.html_url) : '';
        const inner = `${avatar ? `<img src="${esc(avatar)}" alt="" class="contrib-avatar" />`
          : `<span class="contrib-avatar ph">${esc(login.slice(0, 1).toUpperCase() || 'C')}</span>`}
          <span class="contrib-name">${esc(login)}</span>
          <span class="contrib-num">${fmt(n)} ${t('contributions')}</span>`;
        return url
          ? `<a class="contrib-item" href="${esc(url)}" target="_blank" rel="noopener">${inner}</a>`
          : `<div class="contrib-item">${inner}</div>`;
      }).join('')}
    </div>
  </div>`;
}
function openDetail(it) {
  lastDetailItem = it;
  // 软件工具库列表是精简版（126MB→5MB），点开详情时按需取完整介绍。
  // Object.assign 只补字段不换对象引用，收藏/对比/刷新逻辑仍指向同一条目。
  if (it && it.__slim && it.source && it.__detailLoaded !== true) {
    if (it.__detailLoaded !== 'loading') {
      it.__detailLoaded = 'loading';
      api('/api/sources/item?id=' + encodeURIComponent(it.id)).then((full) => {
        if (full && full.ok && full.item) {
          Object.assign(it, full.item);
          it.__detailLoaded = true;
          if (lastDetailItem === it) openDetail(it);
        } else { it.__detailLoaded = false; }
      }).catch(() => { it.__detailLoaded = false; });
    }
  }
  const rise = (Number(it.starsToday) || 0) + (Number(it.delta) || 0);
  const url = String(it.url || '');
  const full = String(it.fullName || '');
  const est1 = it.downloadsEstimated ? '（' + t('estimated') + '）' : '';
  const est2 = it.risingEstimated ? '（' + t('estimated') + '）' : '';
  $('modalBody').innerHTML = `
    <div class="detail-head">
      <div class="detail-mark">${esc((displayName(it) || '?').slice(0, 1))}</div>
      <div class="detail-title">
        <h2>${esc(displayName(it))}</h2>
        <div class="sub">${esc(it.fullName)}${curLang === 'zh' && it.cnName && it.name && it.cnName.toLowerCase() !== String(it.name).toLowerCase() ? ' · ' + esc(it.name) : ''} · ${esc(localizedText(it).intro)}</div>
      </div>
    </div>
    <div class="detail-section">
      <h3>${t('detailIntro')}</h3>
      <div class="detail-desc">${esc(localizedText(it).detail)}</div>
    </div>
    <div class="detail-section">
      <h3>${t('projectData')}</h3>
      <div class="detail-grid">
        <div class="dcell"><div class="dk">${t('dStars')}</div><div class="dv">${fmt(it.stars)}</div></div>
        <div class="dcell"><div class="dk">${t('dForks')}</div><div class="dv">${fmt(it.forks)}</div></div>
        <div class="dcell"><div class="dk">${t('dDownloads')}${est1}</div><div class="dv">${fmt(it.downloads)}</div></div>
        <div class="dcell"><div class="dk">${t('dToday')}${est2}</div><div class="dv">${rise > 0 ? '+' + fmt(rise) : '—'}</div></div>
        <div class="dcell"><div class="dk">${t('dWeek')}</div><div class="dv">${signed(it.delta7)}</div></div>
        <div class="dcell"><div class="dk">${t('dLang')}</div><div class="dv" style="font-size:13px">${esc(curLang === 'zh' ? (it.lang || t('multiLang')) : (it.langEn || (it.lang && !/[\u4e00-\u9fff]/.test(it.lang) ? it.lang : t('multiLang'))))}</div></div>
        <div class="dcell"><div class="dk">${t('dLicense')}</div><div class="dv" style="font-size:13px">${esc(it.license || t('unmarked'))}</div></div>
        <div class="dcell"><div class="dk">${t('openIssues')}</div><div class="dv">${fmt(it.issues)}</div></div>
        <div class="dcell"><div class="dk">${t('forkRatio')}</div><div class="dv">${it.stars ? ((it.forks / it.stars) * 100).toFixed(1) + '%' : '—'}</div></div>
      </div>
      <p class="detail-note">${t('dNote')}</p>
    </div>
    ${communityBlock(it.community)}
    ${contributorsBlock(it.contributors)}
    <div class="detail-section"><h3>${t('sparkTitle')}</h3>${detailSparkBlock(it)}</div>
    <div class="detail-section"><h3>${t('aiSummary')}</h3><div class="ai-summary">${renderAiParts(localizedText(it).aiParts)}</div></div>
    ${(it.noiseReasons && it.noiseReasons.length) ? `<div class="detail-section"><h3>${t('dataQuality')}</h3><div class="rank-tags">${it.noiseReasons.map((r) => `<span class="noise-tag">⚠ ${esc(noiseText(r))}</span>`).join('')}</div></div>` : ''}
    ${(localizedText(it).aiParts.length && (it.topics || it.topicsEn)) ? `<div class="detail-section"><h3>${t('topics')}</h3><div class="rank-tags">${(curLang === 'zh' ? (it.topics || []) : ((it.topicsEn && it.topicsEn.length ? it.topicsEn : it.topics) || [])).map((tp) => `<span class="tag">${esc(tp)}</span>`).join('')}</div></div>` : ''}
    <div class="detail-download" id="detailDl">
      <button class="dl-btn" data-detail-act="download">${t('fastDownload')}</button>
      <div class="dl-hint">${t('dlHint')}</div>
      <div class="dl-progress" id="dlProgress" hidden>
        <div class="dl-bar"><span id="dlBar"></span></div>
        <div class="dl-status" id="dlStatus">${t('dlStarting')}</div>
        <div class="dl-actions">
          <button class="dl-ctl" id="dlPauseBtn" data-dl-act="pause">${t('dlPause')}</button>
          <button class="dl-ctl danger" id="dlDeleteBtn" data-dl-act="delete">${t('dlDelete')}</button>
        </div>
      </div>
    </div>
    <div class="detail-links">
      <a href="${esc(url)}" target="_blank" rel="noopener">${t('viewSource')}</a>
      <a class="ghost" href="${esc(url)}#readme" target="_blank" rel="noopener">${t('viewReadme')}</a>
      <a class="ghost" href="https://star-history.com/#${esc(full)}" target="_blank" rel="noopener">${t('starHistory')}</a>
      ${it.homepage ? `<a class="ghost" href="${esc(it.homepage)}" target="_blank" rel="noopener">${t('viewHome')}</a>` : ''}
      <button class="ghost" data-detail-act="watch">${isWatched(it) ? t('watchedOn') : t('watchOffBtn')}</button>
      <button class="ghost" data-detail-act="fav">${favIcon(getFavLevel(it))} ${favTitle(getFavLevel(it))}</button>
    </div>`;
  $('modal').hidden = false;
  $('modalBody').querySelectorAll('[data-detail-act]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.getAttribute('data-detail-act');
      if (act === 'watch') { toggleWatch(it); openDetail(findItem(it.id) || it); }
      else if (act === 'fav') { cycleFav(it); openDetail(findItem(it.id) || it); }
      else if (act === 'download') { startFastDownload(it, b); }
    });
  });
}
function closeDetail() { $('modal').hidden = true; }

/* ---------------- 下载中心：统一进度 / 成功失败提示 ---------------- */
const dlKnown = new Map();   // id -> { label, notified }
let dlUiTimer = null;
let dlCenterOpen = false;

function fmtSize(n) {
  n = Number(n) || 0;
  if (!n) return '—';
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
  return (n / 1073741824).toFixed(2) + ' GB';
}
function toast(msg, type, clickable) {
  const box = $('toastBox'); if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'info') + (clickable ? ' clickable' : '');
  el.textContent = msg;
  if (clickable) {
    el.setAttribute('data-more', t('dlViewProgress'));
    el.addEventListener('click', () => { openDlCenter(); el.remove(); });
  }
  box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 5000);
}
function watchDl(id, label) {
  if (!id) return;
  dlKnown.set(id, { label: label || '', notified: false });
  ensureDlPolling();
}
function ensureDlPolling() {
  if (dlUiTimer) return;
  dlUiTimer = setInterval(syncDlUi, 1200);
  syncDlUi();
}
/* 打开本地文件/目录：Electron 下 window.open('file:///...') 会被主进程拦截，
   改走 preload 暴露的 IPC；浏览器直开时回退 file:// */
async function openLocal(p) {
  const target = String(p || '');
  if (!target) return;
  if (window.kongai && typeof window.kongai.openPath === 'function') {
    try { await window.kongai.openPath(target); return; } catch {}
  }
  window.open('file:///' + target.replace(/\\/g, '/'));
}
function openDlCenter() {
  dlCenterOpen = true;
  const m = $('dlCenterModal'); if (m) m.hidden = false;
  syncDlUi();
}
function closeDlCenter() {
  dlCenterOpen = false;
  const m = $('dlCenterModal'); if (m) m.hidden = true;
}
async function dlAction(act, id) {
  if (!id) return;
  try {
    const r = await api('/api/dl/' + act, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (r && r.ok === false) toast(tf('dlFailed', r.error || ''), 'error');
    if (act === 'retry' && r && r.ok) watchDl(r.id, (dlKnown.get(id) || {}).label || '');
  } catch (e) { toast(tf('dlFailed', String(e && e.message || e)), 'error'); }
  syncDlUi();
}
function renderDlCenter(jobs) {
  const box = $('dlCenterList'); if (!box || !dlCenterOpen) return;
  if (!jobs.length) { box.innerHTML = '<div class="dl-empty">' + esc(t('dlEmpty')) + '</div>'; return; }
  box.innerHTML = jobs.slice().reverse().map((j) => {
    const st = j.status;
    const label = esc(j.label || j.outPath || j.id);
    const pct = Math.max(0, Math.min(100, Number(j.pct) || 0));
    const statusText = st === 'done' ? esc(t('dlDone'))
      : st === 'error' ? esc(String(j.error || t('dlFailed')))
      : st === 'paused' ? esc(t('dlPaused'))
      : st === 'downloading' ? esc(tf('dlProgress', pct))
      : esc(t('dlStarting'));
    const cls = st === 'done' ? 'ok' : st === 'error' ? 'bad' : st === 'paused' ? 'wait' : 'run';
    const mid = st === 'done'
      ? '<button data-dl-act="open" data-dl-id="' + esc(j.id) + '">' + esc(t('dlOpen')) + '</button>'
      : st === 'error'
        ? '<button data-dl-act="retry" data-dl-id="' + esc(j.id) + '">' + esc(t('dlRetry')) + '</button>'
        : '<button data-dl-act="' + (st === 'paused' ? 'resume' : 'pause') + '" data-dl-id="' + esc(j.id) + '">' + esc(st === 'paused' ? t('dlResume') : t('dlPause')) + '</button>';
    return '<div class="dl-row ' + cls + '">'
      + '<div class="dl-row-top"><span class="dl-row-name">' + label + '</span><span class="dl-row-state">' + statusText + '</span></div>'
      + '<div class="dl-row-bar"><i style="width:' + pct + '%"></i></div>'
      + '<div class="dl-row-meta"><span>' + fmtSize(j.downloaded) + ' / ' + fmtSize(j.total) + '</span>'
      + '<span>' + esc(j.mirror || 'direct') + '</span>'
      + '<span class="dl-row-path">' + esc(j.outPath || '') + '</span></div>'
      + '<div class="dl-row-actions">' + mid + '<button data-dl-act="delete" data-dl-id="' + esc(j.id) + '">' + esc(t('dlDelete')) + '</button></div>'
      + '</div>';
  }).join('');
}
function bindDlCenter() {
  const btn = $('dlCenterBtn'); if (btn) btn.addEventListener('click', openDlCenter);
  const close = $('dlCenterClose'); if (close) close.addEventListener('click', closeDlCenter);
  const mask = $('dlCenterMask'); if (mask) mask.addEventListener('click', closeDlCenter);
  const list = $('dlCenterList');
  if (list) list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dl-act]'); if (!b) return;
    const act = b.getAttribute('data-dl-act'), id = b.getAttribute('data-dl-id');
    if (act === 'open') {
      const j = (window.__dlJobs || []).find((x) => x.id === id);
      if (j && j.outPath) openLocal(j.outPath);
      return;
    }
    dlAction(act, id);
  });
  const clear = $('dlClearDone');
  if (clear) clear.addEventListener('click', async () => {
    const done = (window.__dlJobs || []).filter((j) => j.status === 'done' || j.status === 'error');
    for (const j of done) await dlAction('delete', j.id);
    syncDlUi();
  });
}
function updateDlSummary(jobs) {
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
  const active = jobs.filter((j) => ['probing', 'downloading', 'paused'].indexOf(j.status) >= 0).length;
  const done = jobs.filter((j) => j.status === 'done').length;
  const speed = jobs.reduce((a, j) => a + (Number(j.speed) || 0), 0);
  const bytes = jobs.reduce((a, j) => a + (Number(j.downloaded) || 0), 0);
  const total = jobs.reduce((a, j) => a + (Number(j.total) || 0), 0);
  set('dlSumActive', String(active));
  set('dlSumDone', String(done));
  set('dlSumSpeed', speed > 0 ? fmtSize(speed) + '/s' : '—');
  set('dlSumBytes', fmtSize(bytes));
  const bar = $('dlSumBar');
  if (bar) bar.style.width = (total ? Math.min(100, Math.round(bytes * 100 / total)) : 0) + '%';
}
async function syncDlUi() {
  let r;
  try { r = await api('/api/dl/list'); } catch { return; }
  if (!r || r.ok === false || !Array.isArray(r.jobs)) return;
  const jobs = r.jobs;
  window.__dlJobs = jobs;
  updateDlSummary(jobs);
  const ids = new Map(jobs.map((j) => [j.id, j]));
  for (const id of Array.from(dlKnown.keys())) if (!ids.has(id)) dlKnown.delete(id);
  // 成功 / 失败统一提示，每个任务只弹一次
  for (const j of jobs) {
    const meta = dlKnown.get(j.id); if (!meta || meta.notified) continue;
    if (j.status === 'done') {
      meta.notified = true;
      toast(tf('dlToastDone', meta.label || j.label || ''), 'ok', true);
    } else if (j.status === 'error') {
      meta.notified = true;
      toast(tf('dlToastFail', String(j.error || 'unknown')), 'error', true);
    }
  }
  const active = jobs.filter((j) => ['probing', 'downloading', 'paused'].indexOf(j.status) >= 0).length;
  const badge = $('dlBadge');
  if (badge) { badge.textContent = String(active); badge.hidden = active === 0; }
  renderDlCenter(jobs);
}

/* ---------------- 内置极速下载 ---------------- */
let dlTimer = null;
let dlJob = null;
async function startFastDownload(it, btn) {
  const prog = $('dlProgress'); const bar = $('dlBar'); const status = $('dlStatus');
  if (!prog) return;
  if (btn) { btn.disabled = true; }
  prog.hidden = false;
  bar.style.width = '0%';
  status.textContent = t('dlStarting');
  const oldOpen = prog.querySelector('.dl-open'); if (oldOpen) oldOpen.remove();
  let r;
  try {
    r = await api('/api/dl/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: it.fullName }),
    });
  } catch (e) {
    if (btn) btn.disabled = false;
    status.textContent = tf('dlFailed', String(e && e.message || e));
    return;
  }
  if (!r || r.ok === false) {
    if (btn) btn.disabled = false;
    status.textContent = tf('dlFailed', (r && r.error) || 'unknown');
    return;
  }
  const id = r.id;
  watchDl(id, it.fullName || r.outPath || '');
  status.textContent = r.kind === 'release'
    ? (t('dlReleaseDownloading') + (r.assetName ? ' · ' + r.assetName : ''))
    : t('dlSourceFallback');
  dlJob = { id, paused: false, outPath: r.outPath || '' };
  const pauseBtn = $('dlPauseBtn'); const delBtn = $('dlDeleteBtn');
  if (pauseBtn) {
    pauseBtn.hidden = false;
    pauseBtn.textContent = t('dlPause');
    pauseBtn.onclick = async () => {
      if (!dlJob) return;
      if (!dlJob.paused) {
        try { await api('/api/dl/pause', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: dlJob.id }) }); } catch {}
        dlJob.paused = true; pauseBtn.textContent = t('dlResume'); status.textContent = t('dlPaused');
      } else {
        try { await api('/api/dl/resume', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: dlJob.id }) }); } catch {}
        dlJob.paused = false; pauseBtn.textContent = t('dlPause');
      }
    };
  }
  if (delBtn) {
    delBtn.hidden = false;
    delBtn.onclick = async () => {
      if (!dlJob) return;
      if (dlTimer) clearInterval(dlTimer);
      try { await api('/api/dl/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: dlJob.id }) }); } catch {}
      dlJob = null;
      prog.hidden = true;
      status.textContent = t('dlDeleted');
      if (btn) btn.disabled = false;
    };
  }
  if (dlTimer) clearInterval(dlTimer);
  dlTimer = setInterval(async () => {
    try {
      const s = await api('/api/dl/status?id=' + encodeURIComponent(id));
      if (!s || s.ok === false) { clearInterval(dlTimer); return; }
      bar.style.width = (s.pct || 0) + '%';
      if (s.status === 'done') {
        clearInterval(dlTimer);
        status.textContent = t('dlDone') + (r.assetName ? ' · ' + r.assetName : '');
        if (btn) btn.disabled = false;
        if (pauseBtn) pauseBtn.hidden = true;
        const open = document.createElement('button');
        open.className = 'dl-open';
        open.textContent = t('dlOpen');
        open.addEventListener('click', () => { openLocal(s.outPath); });
        if ($('dlProgress') && !$('dlProgress').querySelector('.dl-open')) $('dlProgress').appendChild(open);
      } else if (s.status === 'error') {
        clearInterval(dlTimer);
        status.textContent = tf('dlFailed', s.error || 'unknown');
        if (btn) btn.disabled = false;
        if (pauseBtn) pauseBtn.hidden = true;
      } else if (s.status === 'paused') {
        status.textContent = t('dlPaused');
        if (pauseBtn) { pauseBtn.hidden = false; pauseBtn.textContent = t('dlResume'); }
      } else {
        status.textContent = tf('dlProgress', s.pct || 0) + (s.mirror && s.mirror !== 'direct' ? ' · ' + s.mirror.replace(/^https?:\/\//, '') : '');
      }
    } catch {}
  }, 600);
}

/* 列表内快速下载：按钮上直接显示进度 */
const quickDls = {};
async function quickDownload(it, el) {
  const key = itemKey(it);
  if (!key || quickDls[key] || !el) return;
  el.textContent = '…';
  let r;
  try {
    r = await api('/api/dl/start', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: it.fullName }),
    });
  } catch (e) { el.textContent = t('actDownload'); return; }
  if (!r || r.ok === false) { el.textContent = t('actDownload'); el.title = tf('dlQuickFail', (r && r.error) || ''); return; }
  const st = { id: r.id, timer: null };
  watchDl(r.id, it.fullName || '');
  quickDls[key] = st;
  el.textContent = '0%';
  st.timer = setInterval(async () => {
    try {
      const s = await api('/api/dl/status?id=' + encodeURIComponent(r.id));
      if (!s || s.ok === false) { clearInterval(st.timer); delete quickDls[key]; el.textContent = t('actDownload'); return; }
      if (s.status === 'done') {
        clearInterval(st.timer); delete quickDls[key];
        el.textContent = t('dlDone'); el.title = t('dlQuickDone') + ' · ' + (s.outPath || '');
        setTimeout(() => { el.textContent = t('actDownload'); }, 2500);
      } else if (s.status === 'error') {
        clearInterval(st.timer); delete quickDls[key];
        el.textContent = t('actDownload'); el.title = tf('dlQuickFail', s.error || '');
      } else if (s.status === 'paused') {
        el.textContent = t('dlPaused');
      } else {
        el.textContent = (s.pct || 0) + '%';
      }
    } catch {}
  }, 700);
}

/* ---------------- 项目对比 ---------------- */
function toggleCompare(it) {
  const k = itemKey(it); if (!k) return;
  const i = compareList.findIndex((x) => itemKey(x) === k);
  if (i >= 0) compareList.splice(i, 1);
  else { if (compareList.length >= 2) compareList.shift(); compareList.push(it); }
  renderCompareBar(); renderBoard();
}
function renderCompareBar() {
  const bar = $('compareBar'); if (!bar) return;
  bar.hidden = compareList.length === 0;
  const nameOf = (it) => it ? (displayName(it) || itemKey(it)) : t('notSelected');
  const s1 = $('cbSlot1'), s2 = $('cbSlot2');
  s1.textContent = nameOf(compareList[0]); s1.classList.toggle('filled', !!compareList[0]);
  s2.textContent = nameOf(compareList[1]); s2.classList.toggle('filled', !!compareList[1]);
  const go = $('compareGo'); if (go) go.disabled = compareList.length < 2;
}
function healthText(it) {
  const h = it && it.health;
  if (!h) return t('healthNone');
  if (h.archived) return t('healthArchived');
  if (h.zombie) return t('healthZombie');
  if (h.active) return t('healthActive');
  return t('healthNormal');
}
function openCompareModal() {
  if (compareList.length < 2) return;
  const [a, b] = compareList;
  const rows = [
    [t('dStars'), fmt(a.stars), fmt(b.stars)],
    [t('dForks'), fmt(a.forks), fmt(b.forks)],
    [t('dToday'), fmtToday(a), fmtToday(b)],
    [t('dWeek'), signed(a.delta7), signed(b.delta7)],
    [t('dLicense'), esc(a.license || t('unmarked')), esc(b.license || t('unmarked'))],
    [t('dLang'), esc(a.lang || t('multiLang')), esc(b.lang || t('multiLang'))],
    [t('health'), healthText(a), healthText(b)],
  ];
  $('compareBody').innerHTML = `<h2>${t('compareTitle')}</h2>
    <table class="cmp-table"><thead><tr><th>${t('metricCol')}</th><th>${esc(a.cnName || a.name || '')}</th><th>${esc(b.cnName || b.name || '')}</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`;
  $('compareModal').hidden = false;
}
function closeCompare() { $('compareModal').hidden = true; }

/* ---------------- 导出 ---------------- */
function exportJSON() {
  const view = applyFilters(collectList());
  if (!view.list.length) { alert(t('exportEmpty')); return; }
  const payload = { exportedAt: new Date().toISOString(), title: view.title, count: view.list.length, items: view.list };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
    '孔爱观测站_' + (view.title || '榜单') + '_' + fileDate() + '.json');
}
function exportImage() {
  const view = applyFilters(collectList());
  const list = view.list.slice(0, 20);
  if (!list.length) { alert(t('exportEmpty')); return; }
  const W = 900, rowH = 40, titleH = 90, H = titleH + list.length * rowH + 24;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#3e9be8'); g.addColorStop(0.55, '#6aa6ec'); g.addColorStop(1, '#f28cc0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, titleH);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  ctx.font = 'bold 26px "Microsoft YaHei",sans-serif';
  ctx.fillText(t('appName') + ' — ' + (view.title || ''), 24, 42);
  ctx.font = '13px "Microsoft YaHei",sans-serif';
  ctx.fillText(t('imgExport') + ' ' + new Date().toLocaleString(LANG_HTML[curLang] || 'zh-CN') + ' · ' + t('imgTotal') + ' ' + view.list.length + ' ' + tf('imgItems', list.length), 24, 68);
  list.forEach((it, i) => {
    const y = titleH + i * rowH;
    ctx.fillStyle = i % 2 ? 'rgba(62,155,232,0.06)' : 'rgba(242,140,192,0.07)';
    ctx.fillRect(0, y, W, rowH);
    ctx.fillStyle = '#5b6b7b'; ctx.font = '13px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(String(i + 1).padStart(2, '0'), 24, y + 25);
    ctx.fillStyle = '#1f2d3d'; ctx.font = 'bold 14px "Microsoft YaHei",sans-serif';
    ctx.fillText(String(displayName(it) || '').slice(0, 26), 64, y + 25);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#3e9be8'; ctx.font = '13px sans-serif';
    ctx.fillText(fmt(it.stars) + ' ★', W - 150, y + 25);
    const d7 = Number(it.delta7) || 0;
    ctx.fillStyle = d7 > 0 ? '#e2566b' : '#9aa7b5';
    ctx.fillText((d7 > 0 ? '+' : '') + fmt(d7) + ' /7d', W - 24, y + 25);
  });
  const name = '孔爱观测站_' + (view.title || '榜单') + '_' + fileDate() + '.png';
  if (c.toBlob) c.toBlob((blob) => { if (blob) downloadBlob(blob, name); }, 'image/png');
  else { const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = name; a.click(); }
}
function exportCSV() {
  const view = applyFilters(collectList());
  if (!view.list.length) { alert(t('exportEmpty')); return; }
  const head = (I18N[curLang].csvHead || I18N.zh.csvHead);
  const rows = view.list.map((it, i) => [
    i + 1, it.cnName || '', it.name || '', it.fullName || '', it.intro || '', it.lang || '', it.license || '',
    it.stars || 0, it.forks || 0, fmtToday(it), signed(it.delta7), it.url || '',
  ]);
  const csv = '\uFEFF' + [head, ...rows].map((r) =>
    r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    '孔爱观测站_' + (view.title || '榜单') + '_' + fileDate() + '.csv');
}

/* ---------------- 实时热度（GitHub Archive 真实 star 事件 + Trending） ---------------- */
async function openRealtime() {
  const m = $('realtimeModal'); if (!m) return;
  m.hidden = false;
  $('realtimeBody').innerHTML = '<div class="empty">' + esc(t('noRealtime')) + '</div>';
  let d;
  try { d = await api('/api/realtime'); } catch { return; }
  // 首次打开若缓存未就绪：触发一次后台热刷新并轮询等待，避免用户点开只看到空白
  if (!d || !d.ok || !((d.archive && d.archive.list || []).length)) {
    try { await api('/api/realtime?force=1'); } catch {}
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      try { d = await api('/api/realtime'); } catch { continue; }
      if (d && d.ok && (d.archive && d.archive.list || []).length) break;
    }
  }
  if (!d || !d.ok) {
    $('realtimeBody').innerHTML = '<div class="empty">' + esc(t('noRealtime')) + '</div>';
    return;
  }
  const arch = d.archive || {};
  const trend = d.trending || {};
  const archRows = (arch.list || []).slice(0, 30).map((it, i) => `
    <div class="rt-row"><span class="rt-no">${i + 1}</span><span class="rt-name">${esc(it.fullName)}</span>
    <span class="rt-star">+${it.stars} ${esc(t('starEvents'))}</span></div>`).join('');
  const trendRows = (trend.list || []).slice(0, 30).map((it, i) => `
    <div class="rt-row"><span class="rt-no">${i + 1}</span><span class="rt-name">${esc(it.fullName)}</span>
    <span class="rt-star">+${it.starsToday} ${esc(t('starEvents'))}</span></div>`).join('');
  $('realtimeBody').innerHTML = `
    <div class="rt-head"><h2>${esc(t('realtime'))}</h2><div class="rt-sub">${esc(t('realtimeTitle'))}</div>
      <div class="rt-meta">${esc(d.updatedAt || '')} · ${esc(d.source || '')}</div></div>
    <h3>${esc(t('trending'))} · GitHub Trending</h3>
    <div class="rt-list">${trendRows || '<div class="empty">—</div>'}</div>
    <h3>${esc(t('realtimeTitle'))}</h3>
    <div class="rt-list">${archRows || '<div class="empty">—</div>'}</div>`;
  // 让每行可点
  $('realtimeBody').querySelectorAll('.rt-row').forEach((row) => {
    const name = row.querySelector('.rt-name');
    if (!name) return;
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => window.open('https://github.com/' + name.textContent, '_blank'));
  });
}

/* ---------------- 主题 / 视图 ---------------- */
function applyTheme() {
  document.body.classList.toggle('dark', darkMode);
  const b = $('themeBtn'); if (b) { b.textContent = darkMode ? '☀️' : '🌙'; b.title = darkMode ? t('themeLight') : t('themeDark'); }
}
function toggleTheme() {
  darkMode = !darkMode;
  try { localStorage.setItem(DARK_KEY, darkMode ? '1' : '0'); } catch {}
  applyTheme();
}
function toggleView() {
  gridMode = !gridMode;
  try { localStorage.setItem(GRID_KEY, gridMode ? '1' : '0'); } catch {}
  renderBoard();
}

/* ---------------- 加载数据（首屏） ---------------- */
async function loadData(force) {
  const btn = $('refreshBtn');
  setSync('', force ? t('syncUpdating') : t('syncLoading'));
  try {
    const r = await api('/api/boards' + (force ? '?force=1' : ''));
    if (r && r.ok) {
      DATA = r;
      // 多源融合层：winget/scoop/chocolatey/repology/gitee 的软件工具条目。
      // 作为独立分类注入，不污染 boards.__all__ 的开源星标总榜；搜索时会被遍历到，扩大覆盖。
      try {
        const src = await api('/api/sources/items' + (force ? '?force=1' : ''));
        // 手动"立即更新"同时触发多源后台刷新（force 模式下 items 接口会触发重抓）
        if (src && src.ok && Array.isArray(src.items) && src.items.length) {
          DATA.categories = DATA.categories || [];
          if (!DATA.categories.find((c) => c.id === '__tools__')) {
            DATA.categories.push({ id: '__tools__', name: '软件工具库', nameEn: 'Software tools', nameKo: '소프트웨어 도구', nameJa: 'ソフトウェアツール', nameFr: 'Outils logiciels', nameRu: 'Инструменты', icon: '🧰', desc: 'winget / Scoop / Chocolatey / Repology / Gitee 可安装软件工具，收录更全', descEn: 'Installable tools from winget, Scoop, Chocolatey, Repology and Gitee' });
          }
          DATA.boards = DATA.boards || {};
          DATA.boards.__tools__ = Object.assign({}, DATA.boards.__tools__, { stars: src.items });
          window.__sourcesMeta = src.meta || {};
        }
      } catch (e) { /* 多源层不可用不影响主榜 */ }
      const n = (r.newArrivals || []).length;
      if ($('sideNewDesc')) $('sideNewDesc').textContent = n
        ? tf('newDescCount', n) : t('dailyNewDesc');
      renderCats(); populateAll(); updateFavCount(); renderBoard();
      applySync(r);
      checkOnboardAlerts();
      startAutoCheck();
    } else {
      setSync('warn', t('syncFailed'));
    }
  } catch (e) {
    setSync('warn', t('syncConnFail'));
  }
  if (force) startRefreshPolling();
}

/* 同步状态文案 */
function freshText(r) {
  const ts = Number(r && r.ts);
  if (!Number.isFinite(ts) || !ts) return t('syncUpdated');
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return t('syncJustNow');
  if (min < 60) return tf('syncMin', min);
  const h = Math.floor(min / 60);
  if (h < 24) return tf('syncHour', h);
  return tf('syncDay', Math.floor(h / 24));
}
function applySync(r) {
  const warns = (r && r.warnings) || [];
  const age = Number(r && r.ts) ? (Date.now() - Number(r.ts)) : 0;
  const stale = age > AUTO_REFRESH_MS;
  if (warns.length) {
    setSync('warn', freshText(r) + ' · ' + t('syncPartial'));
    $('notice').hidden = false;
    const sep = (curLang === 'zh' || curLang === 'ja') ? '；' : '; ';
    $('notice').textContent = t('noticePrefix') + warns.join(sep) + t('noticeSuffix');
  } else if (stale) {
    setSync('warn', freshText(r) + ' · ' + t('syncStale'));
    $('notice').hidden = true;
  } else {
    setSync('live', freshText(r));
    $('notice').hidden = true;
  }
}

/* 后台更新轮询 */
function startRefreshPolling() {
  if (refreshTimer) return;
  const btn = $('refreshBtn');
  btn.classList.add('busy'); btn.disabled = true;
  refreshDeadline = Date.now() + 260000; // 后端硬超时 240s，前端等待窗口必须更长，否则提前判失败
  setSync('', t('syncBgWait'));
  // 两路更新完成后统一刷新视图：GitHub 主榜 + 软件工具库多源。
  // 旧实现只拉 /api/boards，工具库一直是首屏那份旧缓存，用户会以为“更新没用”。
  const refreshViews = async () => {
    try {
      const [fresh, src] = await Promise.all([
        api('/api/boards'),
        api('/api/sources/items')
      ]);
      if (fresh && fresh.ok && fresh.boards) {
        DATA = fresh;
        if (src && src.ok && Array.isArray(src.items) && src.items.length) {
          DATA.categories = DATA.categories || [];
          if (!DATA.categories.find((c) => c.id === '__tools__')) {
            DATA.categories.push({ id: '__tools__', name: '软件工具库', nameEn: 'Software tools', nameKo: '소프트웨어 도구', nameJa: 'ソフトウェアツール', nameFr: 'Outils logiciels', nameRu: 'Инструменты', icon: '🧰', desc: 'winget / Scoop / Chocolatey / Repology / Gitee 可安装软件工具，收录更全', descEn: 'Installable tools from winget, Scoop, Chocolatey, Repology and Gitee' });
          }
          DATA.boards = DATA.boards || {};
          DATA.boards.__tools__ = Object.assign({}, DATA.boards.__tools__, { stars: src.items });
          window.__sourcesMeta = src.meta || {};
        }
        renderCats(); populateAll(); renderBoard();
        applySync(fresh); checkOnboardAlerts();
        return fresh;
      }
    } catch (e) {}
    return null;
  };
  const tick = async () => {
    let st = null;
    try { st = await api('/api/refresh-status'); } catch (e) {}
    // 必须两路都停才算更新完成：只看主榜会在工具库还在后台抓时提前结束。
    const done = st && st.running === false && st.sourcesRunning === false;
    const expired = Date.now() > refreshDeadline;
    if (done || expired || !st) {
      clearInterval(refreshTimer); refreshTimer = null;
      btn.classList.remove('busy'); btn.disabled = false;
      if (!st) { setSync('warn', t('syncBgUnavailable')); return; }
      const fresh = await refreshViews();
      if (!fresh) { setSync('warn', t('syncRefreshFail')); return; }
      const errs = [];
      if (st.lastError) errs.push('榜单');
      if (st.sourcesLastError) errs.push('工具库');
      if (errs.length) {
        setSync('warn', t('syncBgIncomplete') + ' · ' + errs.join('/'));
        $('notice').hidden = false;
        $('notice').textContent = t('noticePrefix') + errs.join('/') + t('noticeSuffix');
      } else {
        setSync('live', t('syncBgDone') + ' · ' + (fresh.updatedAt || t('syncJustNow')));
      }
      return;
    }
    const waiting = [];
    if (st.running) waiting.push('榜单');
    if (st.sourcesRunning) waiting.push('工具库');
    setSync('', t('syncBgDots') + (waiting.length ? ' · ' + waiting.join('+') : ''));
  };
  refreshTimer = setInterval(tick, 2000);
  setTimeout(tick, 300);
}

/* 搜索 */
function doSearch(q) {
  renderLimit = 100;
  searchQuery = String(q || '').trim();
  $('searchClear').hidden = !searchQuery;
  renderBoard();
}

/* 自动新鲜度检查 */
function checkFreshness() {
  if (!DATA || !DATA.ts) return;
  const age = Date.now() - Number(DATA.ts);
  if (age < AUTO_REFRESH_MS) return;
  if (Date.now() - lastAutoCheckAt < AUTO_REFRESH_MS) return;
  lastAutoCheckAt = Date.now();
  setSync('', t('syncAuto10'));
  loadData(true);
}
function startAutoCheck() {
  if (autoCheckTimer) clearInterval(autoCheckTimer);
  autoCheckTimer = setInterval(checkFreshness, 60 * 1000);
  if (document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkFreshness(); });
  }
}

/* ---------------- 键盘快捷键 ---------------- */
function clearSelection() {
  selectedIndex = -1;
  document.querySelectorAll('#rankList .rank-item.selected').forEach((x) => x.classList.remove('selected'));
}
function handleKey(e) {
  const tag = (e.target && e.target.tagName) || '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
  if (e.key === 'Escape') {
    closeDetail(); closeCompare();
    $('tokenModal').hidden = true; $('aboutModal').hidden = true;
    $('donateModal').hidden = true; $('qrZoomModal').hidden = true;
    clearSelection(); return;
  }
  if (e.key === '?') {
    e.preventDefault();
    $('aboutModal').hidden = false;
    return;
  }
  if (typing) return;
  if (e.key === '/') { e.preventDefault(); $('searchInput').focus(); return; }
  const items = Array.from(document.querySelectorAll('#rankList .rank-item'));
  if (!items.length) return;
  if (e.key === 'j' || e.key === 'k') {
    e.preventDefault();
    let i = selectedIndex;
    if (i < 0) i = e.key === 'j' ? 0 : items.length - 1;
    else i += e.key === 'j' ? 1 : -1;
    i = Math.max(0, Math.min(items.length - 1, i));
    selectedIndex = i;
    items.forEach((x) => x.classList.remove('selected'));
    items[i].classList.add('selected');
    items[i].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'o') {
    if (selectedIndex >= 0) { const it = curViewList[selectedIndex]; if (it) openDetail(it); }
  } else if (e.key === 's') {
    if (selectedIndex >= 0) { const it = curViewList[selectedIndex]; if (it) cycleFav(it); }
  }
}

/* /api/status 额度与限流展示（字段缺失时静默留空） */
function renderQuota(s) {
  const box = $('tokenQuota'); if (!box) return;
  if (!s || typeof s !== 'object') { box.textContent = ''; return; }
  const parts = [];
  if (s.apiRemaining != null && Number.isFinite(Number(s.apiRemaining))) {
    parts.push(tf('apiQuota', s.apiRemaining));
  }
  const rl = s.rateLimit;
  if (rl && typeof rl === 'object') {
    const rem = Number(rl.remaining), lim = Number(rl.limit);
    if (Number.isFinite(rem) && Number.isFinite(lim)) {
      let at = rl.reset || rl.at || '';
      // reset 为秒级 epoch，at 为毫秒级，需归一化避免显示成 1970 年
      if (typeof at === 'number') {
        try { at = new Date(at < 1e12 ? at * 1000 : at).toLocaleString(); } catch {}
      }
      parts.push(tf('rateLimitInfo', rem, lim, at || t('unknown')));
    }
  }
  box.textContent = parts.join(' · ');
}

/* Webhook 配置：GET 读回，POST 保存（后端字段未到时优雅降级） */
async function loadWebhooks() {
  try {
    const w = await api('/api/webhooks');
    if (!w || typeof w !== 'object') return;
    // GET 只回传是否配置（脱敏），不回传 URL；字符串时才回填，布尔值仅提示状态。
    const set = (id, key) => {
      const el = $(id);
      if (!el) return;
      if (typeof w[key] === 'string') el.value = w[key];
      else if (typeof w[key] === 'boolean') el.value = '';
    };
    set('webhookFeishu', 'feishu'); set('webhookDingtalk', 'dingtalk'); set('webhookSlack', 'slack');
    const on = ['feishu', 'dingtalk', 'slack'].filter((k) => w[k] === true).map((k) => t(k));
    const tip = $('webhookTip');
    if (tip) tip.textContent = on.length ? (t('webhookEnabled') + '：' + on.join(' / ')) : t('webhookDisabled');
  } catch {}
}
async function saveWebhooks() {
  const payload = {
    feishu: ($('webhookFeishu').value || '').trim(),
    dingtalk: ($('webhookDingtalk').value || '').trim(),
    slack: ($('webhookSlack').value || '').trim(),
  };
  try {
    const r = await api('/api/webhooks', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    $('webhookTip').textContent = (r && r.ok === false) ? t('webhookSaveFail') : t('webhookSaved');
  } catch (e) {
    $('webhookTip').textContent = t('webhookSaveFail');
  }
}

/* ---------------- 事件绑定 ---------------- */
function bind() {
  $('refreshBtn').addEventListener('click', () => loadData(true));
  $('themeBtn').addEventListener('click', toggleTheme);
  if ($('langSelect')) $('langSelect').addEventListener('change', (e) => setLang(e.target.value));
  // 搜索
  let sTimer = null;
  $('searchInput').addEventListener('input', (e) => {
    clearTimeout(sTimer);
    sTimer = setTimeout(() => doSearch(e.target.value), 120);
  });
  $('searchClear').addEventListener('click', () => {
    $('searchInput').value = ''; doSearch(''); $('searchInput').focus();
  });
  // 筛选
  $('langFilter').addEventListener('change', (e) => { langFilter = e.target.value; renderBoard(); });
  $('licenseFilter').addEventListener('change', (e) => { licenseFilter = e.target.value; renderBoard(); });
  $('updateFilter').addEventListener('change', (e) => { updateFilter = e.target.value; renderBoard(); });
  $('topicFilter').addEventListener('change', (e) => { topicFilter = e.target.value; renderBoard(); });
  $('noiseChk').addEventListener('change', (e) => { hideNoise = !!e.target.checked; renderBoard(); });
  $('readLaterBtn').addEventListener('click', () => { readLaterOnly = !readLaterOnly; renderBoard(); });
  // 只看收藏
  $('favBtn').addEventListener('click', () => {
    favOnly = !favOnly;
    $('favBtn').classList.toggle('active', favOnly);
    renderBoard();
  });
  // 视图切换
  $('viewBtn').addEventListener('click', toggleView);
  // 导出
  $('exportBtn').addEventListener('click', exportCSV);
  $('exportJsonBtn').addEventListener('click', exportJSON);
  $('exportImgBtn').addEventListener('click', exportImage);
  // 对比栏
  $('compareGo').addEventListener('click', openCompareModal);
  $('compareClear').addEventListener('click', () => { compareList = []; renderCompareBar(); renderBoard(); });
  $('compareClose').addEventListener('click', closeCompare);
  $('compareMask').addEventListener('click', closeCompare);
  // 提醒横幅
  if ($('notifBanner')) $('notifBanner').addEventListener('click', () => { $('notifBanner').hidden = true; });
  // 新上架 tab（高亮统一由 renderBoard 同步）
  if ($('tabNew')) $('tabNew').addEventListener('click', () => setBoard('new'));
  if ($('newSortBox')) $('newSortBox').addEventListener('click', (e) => {
    const b = e.target.closest('.ns-btn'); if (!b) return;
    newSort = b.dataset.newSort === 'stars' ? 'stars' : 'time';
    renderLimit = 100;
    renderBoard();
  });
  if ($('sideNew')) $('sideNew').addEventListener('click', () => setBoard('new'));
  $('tabs').querySelectorAll('.tab').forEach((t) => {
    if (t.id === 'tabNew') return;
    t.addEventListener('click', () => setBoard(t.dataset.board));
  });
  // 开发者榜
  if ($('devEntry')) $('devEntry').addEventListener('click', () => {
    devMode = true;
    renderLimit = 100;
    searchQuery = ''; $('searchInput').value = ''; $('searchClear').hidden = true;
    $('content') && ($('content').scrollTop = 0);
    renderBoard();
  });
  // 实时热度
  if ($('realtimeEntry')) $('realtimeEntry').addEventListener('click', openRealtime);
  if ($('realtimeClose')) $('realtimeClose').addEventListener('click', () => { $('realtimeModal').hidden = true; });
  if ($('realtimeMask')) $('realtimeMask').addEventListener('click', () => { $('realtimeModal').hidden = true; });
  $('modalClose').addEventListener('click', closeDetail);
  $('modalMask').addEventListener('click', closeDetail);
  // 关于我们
  if ($('aboutBtn')) $('aboutBtn').addEventListener('click', () => { $('aboutModal').hidden = false; });
  if ($('aboutClose')) $('aboutClose').addEventListener('click', () => { $('aboutModal').hidden = true; });
  if ($('aboutMask')) $('aboutMask').addEventListener('click', () => { $('aboutModal').hidden = true; });
  // 打赏
  if ($('donateBtn')) $('donateBtn').addEventListener('click', () => { $('donateModal').hidden = false; });
  if ($('donateClose')) $('donateClose').addEventListener('click', () => { $('donateModal').hidden = true; });
  if ($('donateMask')) $('donateMask').addEventListener('click', () => { $('donateModal').hidden = true; });
  document.querySelectorAll('.donate-qr').forEach((img) => {
    img.addEventListener('click', () => { $('qrZoomImg').src = img.src; $('qrZoomModal').hidden = false; });
  });
  if ($('qrZoomMask')) $('qrZoomMask').addEventListener('click', () => { $('qrZoomModal').hidden = true; });
  if ($('qrZoomModal')) $('qrZoomModal').addEventListener('click', (e) => {
    if (e.target.id === 'qrZoomModal') $('qrZoomModal').hidden = true;
  });
  // 接口令牌 + Webhook
  $('tokenBtn').addEventListener('click', async () => {
    $('tokenModal').hidden = false;   // 先打开，数据异步补，点击零等待
    $('tokenInput').value = '';
    $('tokenTip').textContent = '';
    $('webhookTip').textContent = '';
    if ($('downloadPathTip')) $('downloadPathTip').textContent = '';
    const s = await api('/api/status').catch(() => null);
    $('tokenTip').textContent = s && s.tokenSet ? t('tokenSetTip') : '';
    renderQuota(s);
    loadWebhooks();
    try {
      const st = await api('/api/settings');
      if (st && st.ok) {
        if ($('downloadPathInput')) { $('downloadPathInput').value = st.downloadDir || ''; $('downloadPathInput').placeholder = st.defaultDir || ''; }
      }
    } catch {}
  });
  $('tokenClose').addEventListener('click', () => { $('tokenModal').hidden = true; });
  $('tokenMask').addEventListener('click', () => { $('tokenModal').hidden = true; });
  $('tokenSave').addEventListener('click', async () => {
    const tok = $('tokenInput').value.trim();
    if (!tok) { $('tokenTip').textContent = t('tokenEmptyTip'); return; }
    const r = await api('/api/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok }) });
    $('tokenTip').textContent = r && r.ok !== false ? t('tokenSavedTip') : t('tokenSaveFail');
    $('tokenModal').hidden = true;
    loadData(true);
  });
  $('tokenClear').addEventListener('click', async () => {
    await api('/api/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: '' }) });
    $('tokenTip').textContent = t('tokenClearedTip');
    $('tokenInput').value = '';
  });
  if ($('webhookSave')) $('webhookSave').addEventListener('click', saveWebhooks);
  if ($('downloadPathSave')) $('downloadPathSave').addEventListener('click', async () => {
    const v = ($('downloadPathInput') && $('downloadPathInput').value || '').trim();
    try {
      const r = await api('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ downloadDir: v }) });
      $('downloadPathTip').textContent = r && r.ok ? t('pathSaved') : t('pathSaveFail');
    } catch { $('downloadPathTip').textContent = t('pathSaveFail'); }
  });
  if ($('downloadPathPick')) $('downloadPathPick').addEventListener('click', async () => {
    const tip = $('downloadPathTip');
    if (tip) tip.textContent = '…';
    const apply = (p) => {
      if (!p) return false;
      if ($('downloadPathInput')) $('downloadPathInput').value = p;
      if (tip) tip.textContent = t('pathPicked');
      return true;
    };
    // 首选 Electron 原生目录对话框：路径直接是 UTF-8，中文文件夹名不乱码
    try {
      if (window.kongai && typeof window.kongai.pickDir === 'function') {
        const r = await window.kongai.pickDir();
        if (r && r.ok && r.path) { apply(r.path); return; }
        if (r && r.canceled) { if (tip) tip.textContent = ''; return; }
      }
    } catch { /* 原生通道不可用时回退 HTTP */ }
    // 兜底：本地服务 PowerShell 选目录（Base64 解码，兼容中文）
    try {
      const resp = await fetch('/api/pick-dir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const r = await resp.json();
      if (r && r.ok && r.path) apply(r.path);
      else if (r && r.canceled) { if (tip) tip.textContent = ''; }
      else if (r && r.ok === false) { if (tip) tip.textContent = t('pathPickFail'); }
      else if (tip) tip.textContent = '';
    } catch { if (tip) tip.textContent = t('pathPickFail'); }
  });
  document.addEventListener('keydown', handleKey);
}

/* 初始化偏好 */
try { darkMode = localStorage.getItem(DARK_KEY) === '1'; } catch {}
try { gridMode = localStorage.getItem(GRID_KEY) === '1'; } catch {}
try { curLang = localStorage.getItem(LANG_KEY) || 'zh'; } catch {}
if (LANGS.indexOf(curLang) < 0) curLang = 'zh';
watched = loadWatched();
notified = loadNotified();
applyTheme();
applyI18n();

bind();
bindDlCenter();
ensureDlPolling();
loadData(false);
