import Key from "../i18nKey";
import type { Translation } from "../translation";

export const zh_CN: Translation = {
	[Key.home]: "首页",
	[Key.about]: "关于",
	[Key.archive]: "归档",
	[Key.search]: "搜索",
	[Key.searchNoResults]: "未找到相关结果。",
	[Key.searchRetry]: "重试",
	[Key.searchUnavailable]: "搜索暂时不可用，请稍后再试。",
	[Key.searchTypeSomething]: "输入关键词开始搜索",
	[Key.searchLoading]: "正在搜索...",
	[Key.searchContent]: "内容",
	[Key.searchViewMore]: "查看更多结果（还有 {count} 条）",
	[Key.other]: "其他",

	// 导航栏菜单分组
	[Key.navArticles]: "文章",
	[Key.navSocial]: "社交",
	[Key.navMine]: "我的",
	[Key.navAbout]: "关于",
	[Key.navLinks]: "链接",
	[Key.all]: "全部",

	[Key.tags]: "标签",
	[Key.categories]: "分类",
	[Key.allCategories]: "全部分类",
	[Key.allTags]: "全部标签",
	[Key.allSeries]: "全部系列",
	[Key.recentPosts]: "最新文章",
	[Key.postList]: "文章列表",
	[Key.tableOfContents]: "目录",
	[Key.backToTop]: "返回顶部",
	[Key.scrollToComments]: "跳转到评论区",
	[Key.tocEmpty]: "当前页面暂无目录",

	[Key.comments]: "评论",
	[Key.commentSection]: "评论区",
	[Key.commentSubtitle]: "欢迎分享你的想法，参与讨论",
	[Key.commentNotConfigured]: "评论功能暂未配置",

	[Key.friends]: "友链",
	[Key.friendsDescription]: "这里收录了我的友链，欢迎互访交流",
	[Key.searchFriends]: "搜索友链...",
	[Key.friendsEmpty]: "暂无友链",

	// 项目展示页
	[Key.projects]: "项目",
	[Key.projectsDescription]: "展示我开发与维护的项目",
	[Key.projectDetails]: "查看详情",
	[Key.projectBack]: "返回项目列表",
	[Key.projectEmpty]: "暂无项目",
	[Key.projectSearch]: "搜索项目",
	[Key.projectStatusPlanning]: "计划中",
	[Key.projectStatusDeveloping]: "开发中",
	[Key.projectStatusActive]: "活跃",
	[Key.projectStatusPublished]: "已发布",
	[Key.projectStatusArchived]: "已归档",

	[Key.uncategorized]: "未分类",
	[Key.noTags]: "无标签",

	[Key.wordCount]: "字",
	[Key.wordsCount]: "字",
	[Key.minuteCount]: "分钟",
	[Key.minutesCount]: "分钟",
	[Key.postCount]: "篇文章",
	[Key.postsCount]: "篇文章",
	[Key.tagsCount]: "个标签",
	[Key.noData]: "暂无数据",

	[Key.themeColor]: "主题色",
	[Key.displaySettingsLanguage]: "语言",
	[Key.settingsResetToDefault]: "恢复默认",
	[Key.navMobileMenu]: "导航菜单",
	[Key.navMobileMenuClose]: "关闭菜单",
	[Key.navDisplaySettings]: "显示设置",
	[Key.navMenuButton]: "菜单",
	[Key.navSearchPanel]: "搜索",
	[Key.navThemeMode]: "浅色/深色模式",
	[Key.navGoToAbout]: "前往关于页",
	[Key.navTabs]: "标签页",
	[Key.advertisementClose]: "关闭",
	[Key.shareGeneratePoster]: "生成分享海报",

	[Key.lightMode]: "浅色",
	[Key.darkMode]: "深色",
	[Key.systemMode]: "跟随系统",

	[Key.more]: "更多",
	[Key.collapse]: "收起",

	[Key.author]: "作者",
	[Key.publishedAt]: "发布于",
	[Key.updatedAt]: "更新于",
	[Key.readTime]: "阅读时长",
	[Key.license]: "许可协议",
	[Key.bangumi]: "番组计划",

	// 番组计划筛选和状态文本
	[Key.bangumiSubtitle]: "我的 Bangumi 收藏记录",
	[Key.bangumiFilterAll]: "全部",
	[Key.bangumiFilterWatched]: "看过",
	[Key.bangumiFilterWatching]: "在看",
	[Key.bangumiFilterWish]: "想看",
	[Key.bangumiFilterOnHold]: "搁置",
	[Key.bangumiFilterDropped]: "抛弃",
	[Key.bangumiFilterGamePlayed]: "玩过",
	[Key.bangumiFilterGamePlaying]: "在玩",
	[Key.bangumiFilterGameWish]: "想玩",
	[Key.bangumiFilterBookRead]: "读过",
	[Key.bangumiFilterBookReading]: "在读",
	[Key.bangumiFilterBookWish]: "想读",
	[Key.bangumiFilterMusicListened]: "听过",
	[Key.bangumiFilterMusicListening]: "在听",
	[Key.bangumiFilterMusicWish]: "想听",
	[Key.bangumiStatusWish]: "想看",
	[Key.bangumiStatusWatched]: "看过",
	[Key.bangumiStatusWatching]: "在看",
	[Key.bangumiEpisodeProgress]: "{count} 集",
	[Key.bangumiEpisodesWatched]: "已看 {count} 集",
	[Key.bangumiStatusOnHold]: "搁置",
	[Key.bangumiStatusDropped]: "抛弃",
	[Key.bangumiStatusGameWish]: "想玩",
	[Key.bangumiStatusGamePlayed]: "玩过",
	[Key.bangumiStatusGamePlaying]: "在玩",
	[Key.bangumiStatusBookWish]: "想读",
	[Key.bangumiStatusBookRead]: "读过",
	[Key.bangumiStatusBookReading]: "在读",
	[Key.bangumiStatusMusicWish]: "想听",
	[Key.bangumiStatusMusicListened]: "听过",
	[Key.bangumiStatusMusicListening]: "在听",
	[Key.bangumiStatusUnknown]: "未知",
	[Key.bangumiNoData]: "暂无数据",
	[Key.bangumiNoDataDescription]: "该分类下暂无条目",
	[Key.bangumiEmpty]: "暂无数据",
	[Key.bangumiEmptyReason]: "可能的原因：用户名不存在、网络连接异常或 API 限制",
	[Key.bangumiFetchError]: "Bangumi 数据加载失败",
	[Key.bangumiFetchErrorDesc]:
		"无法从 Bangumi 网关加载收藏数据，请稍后刷新重试。",
	[Key.bangumiNotConfigured]: "未配置 Bangumi 用户 ID",
	[Key.bangumiNotConfiguredDesc]:
		"请在站点配置中填写你的 Bangumi 用户 ID 以启用此页面。",

	// 番组分类
	[Key.bangumiCategoryBook]: "书籍",
	[Key.bangumiCategoryAnime]: "动画",
	[Key.bangumiCategoryMusic]: "音乐",
	[Key.bangumiCategoryGame]: "游戏",
	[Key.bangumiCategoryReal]: "三次元",

	// 番组数据更新
	[Key.bangumiLastUpdated]: "数据更新日期",

	// MyAnimeList
	[Key.mal]: "MyAnimeList",
	[Key.malSubtitle]: "我的 MyAnimeList 收藏记录",
	[Key.malCategoryAnime]: "动画",
	[Key.malCategoryManga]: "漫画",
	[Key.malFilterAll]: "全部",
	[Key.malStatusWatching]: "在看",
	[Key.malStatusReading]: "在读",
	[Key.malStatusCompleted]: "已看完",
	[Key.malStatusOnHold]: "搁置",
	[Key.malStatusDropped]: "抛弃",
	[Key.malStatusPlanToWatch]: "想看",
	[Key.malStatusPlanToRead]: "想读",
	[Key.malNoData]: "暂无数据",
	[Key.malNoDataDescription]: "该分类下暂无条目",
	[Key.malEmpty]: "暂无数据",
	[Key.malEmptyReason]:
		"可能的原因：用户名不存在、列表为私密、Client ID 无效或网络连接异常",
	[Key.malFetchError]: "MyAnimeList 数据加载失败",
	[Key.malFetchErrorDesc]:
		"构建时从 MyAnimeList API 获取数据失败。请确认用户名和 Client ID 正确，且列表为公开状态。",
	[Key.malNotConfigured]: "尚未配置 MyAnimeList 用户信息",
	[Key.malNotConfiguredDesc]:
		"请在站点配置中填写你的 MyAnimeList 用户名和 Client ID（列表需为公开状态）。",
	[Key.malLastUpdated]: "数据更新日期",
	[Key.malSeasonWinter]: "冬季",
	[Key.malSeasonSpring]: "春季",
	[Key.malSeasonSummer]: "夏季",
	[Key.malSeasonFall]: "秋季",

	// 分页
	[Key.paginationPrev]: "上一页",
	[Key.paginationNext]: "下一页",
	[Key.paginationPage]: "第",
	[Key.paginationJump]: "跳转到指定页",

	// 404 页面
	[Key.notFound]: "404",
	[Key.notFoundTitle]: "找不到页面",
	[Key.notFoundDescription]: "你访问的页面不存在或已移动。",
	[Key.backToHome]: "返回首页",

	// RSS 页面
	[Key.rss]: "RSS 订阅",
	[Key.rssDescription]: "订阅以获取最新更新",
	[Key.rssSubtitle]: "通过 RSS 订阅，及时获取最新文章",
	[Key.rssLink]: "RSS 链接",
	[Key.rssCopyToReader]: "复制链接到你的 RSS 阅读器",
	[Key.rssCopyLink]: "复制链接",
	[Key.rssLatestPosts]: "最新文章",
	[Key.rssWhatIsRSS]: "什么是 RSS？",
	[Key.rssWhatIsRSSDescription]:
		"RSS（Really Simple Syndication）是一种用于发布更新内容的标准格式。通过 RSS，你可以：",
	[Key.rssBenefit1]: "及时获取网站最新内容，无需手动访问",
	[Key.rssBenefit2]: "在一个地方管理多个网站的订阅",
	[Key.rssBenefit3]: "不错过重要更新与文章",
	[Key.rssBenefit4]: "享受无广告的纯净阅读体验",
	[Key.rssHowToUse]: "推荐使用 Feedly、Inoreader 或其他 RSS 阅读器订阅本站。",
	[Key.rssCopied]: "RSS 链接已复制到剪贴板",
	[Key.rssCopyFailed]: "复制失败，请手动复制链接",

	// 最后编辑时间卡片
	[Key.lastModifiedPrefix]: "最后更新于 ",
	[Key.lastModifiedOutdated]: "部分内容可能已过时",
	[Key.lastModifiedDaysAgo]: "距今已过 {days} 天",
	[Key.year]: "年",
	[Key.month]: "月",
	[Key.day]: "日",
	[Key.hour]: "时",
	[Key.minute]: "分",
	[Key.second]: "秒",

	// 访问量统计
	[Key.pageViews]: "浏览量",
	[Key.pageViewsLoading]: "加载中...",

	// 置顶
	[Key.pinned]: "置顶",

	// 文章语言与翻译提示 (Chrome-style)
	[Key.articleLangNoticeLabel]: "文章语言",
	[Key.articleLangAvailable]: "本文提供其他语言版本",
	[Key.articleLangMismatch]: "本文使用 {language} 撰写，暂无当前语言译文",
	[Key.articleLangHasTranslation]: "本文以 {original} 撰写，已有 {target} 译文",
	[Key.articleLangReadingTranslation]:
		"当前阅读 {current} 译文（原文：{original}）",
	[Key.articleLangSwitchTo]: "阅读 {language} 译文",
	[Key.articleLangViewOriginal]: "查看原文（{language}）",
	[Key.articleLangOtherVersions]: "其他语言：",

	// 无障碍标签
	[Key.viewCategoryPosts]: "查看「{category}」分类下的全部文章",
	[Key.viewTagPosts]: "查看「{tag}」标签下的全部文章",

	// 相关文章推荐
	[Key.relatedPosts]: "相关文章",
	[Key.randomPosts]: "随机文章",
	[Key.smartRecommend]: "智能推荐",
	[Key.randomRecommend]: "随机推荐",
	[Key.noRelatedPosts]: "暂无相关文章",
	[Key.noRandomPosts]: "暂无随机文章",

	// 文章系列
	[Key.series]: "系列",
	[Key.seriesPartOf]: "所属系列",
	[Key.seriesPart]: "第 {n} 篇",
	[Key.seriesThisArticle]: "本文",
	[Key.noSeries]: "暂无系列",

	// 壁纸模式
	[Key.wallpaperMode]: "壁纸模式",
	[Key.wallpaperBannerMode]: "横幅壁纸",
	[Key.wallpaperFullscreenMode]: "全屏壁纸",
	[Key.fullscreenLayout]: "全屏布局",
	[Key.fullscreenClassicLayout]: "经典模式",
	[Key.fullscreenHeroLayout]: "Hero 模式",
	[Key.wallpaperOverlayMode]: "覆盖透明",
	[Key.wallpaperNoneMode]: "纯色背景",

	// 壁纸设置
	[Key.wallpaperSettings]: "壁纸设置",
	[Key.wallpaperTitle]: "首页壁纸标题",
	[Key.wallpaperCarousel]: "壁纸轮播",
	[Key.gradientTransition]: "渐变过渡",

	[Key.overlaySettings]: "透明设置",
	[Key.overlayOpacity]: "壁纸透明度",
	[Key.overlayBlur]: "背景模糊度",
	[Key.overlayCardOpacity]: "卡片透明度",

	// 设置面板标签
	[Key.settingsTabAppearance]: "外观",
	[Key.settingsTabWallpaper]: "壁纸",

	// 卡片样式
	[Key.cardSettings]: "卡片样式",
	[Key.cardBorder]: "卡片边框与阴影",
	[Key.cardFollowTheme]: "卡片跟随主题色",

	// 文章布局
	[Key.postListLayout]: "文章布局",
	[Key.postListLayoutList]: "列表",
	[Key.postListLayoutGrid]: "网格",

	// 打赏页面
	[Key.sponsor]: "打赏",
	[Key.sponsorTitle]: "支持创作",
	[Key.sponsorDescription]: "如果这些内容对你有帮助，欢迎通过以下方式支持。",
	[Key.sponsorList]: "支持列表",
	[Key.sponsorEmpty]: "暂无支持记录",
	[Key.scanToSponsor]: "扫码打赏",
	[Key.sponsorGoTo]: "前往支持",
	[Key.sponsorButton]: "支持与分享",
	[Key.sponsorButtonText]: "如果这篇文章对你有帮助，欢迎分享或支持。",

	[Key.shareOnSocial]: "分享文章",
	[Key.shareOnSocialDescription]: "如果这篇文章对你有帮助，欢迎分享给更多人。",

	// 站点统计
	[Key.siteStats]: "站点统计",
	[Key.siteStatsPostCount]: "文章",
	[Key.siteStatsCategoryCount]: "分类",
	[Key.siteStatsTagCount]: "标签",
	[Key.siteStatsTotalWords]: "总字数",
	[Key.siteStatsRunningDays]: "运行时长",
	[Key.siteStatsLastUpdate]: "最后活动",
	[Key.siteStatsDaysAgo]: "{days} 天前",
	[Key.siteStatsDays]: "{days} 天",
	[Key.today]: "今天",

	// 站点信息
	[Key.siteInfo]: "站点信息",
	[Key.siteInfoBuildTime]: "构建时间",
	[Key.siteInfoBuildPlatform]: "构建平台",
	[Key.siteInfoBlogVersion]: "博客版本",
	[Key.siteInfoAstroVersion]: "Astro",
	[Key.siteInfoNodeVersion]: "Node",
	[Key.siteInfoPnpmVersion]: "pnpm",
	[Key.siteInfoSystem]: "系统信息",
	[Key.siteInfoExpand]: "展开构建信息",
	[Key.siteInfoCollapse]: "收起构建信息",
	[Key.siteInfoDomain]: "站点域名",
	[Key.siteInfoLicense]: "文章许可",

	[Key.advertisement]: "广告",

	[Key.shareArticle]: "分享",
	[Key.generatingPoster]: "正在生成海报...",
	[Key.copied]: "已复制",
	[Key.copyLink]: "复制链接",
	[Key.viewMarkdown]: "查看 Markdown",
	[Key.copyMarkdown]: "复制 Markdown",
	[Key.downloadMarkdown]: "下载",
	[Key.postAttachments]: "附件",
	[Key.savePoster]: "保存海报",
	[Key.scanToRead]: "扫码阅读文章",

	// 代码块折叠配置
	[Key.codeCollapsibleShowMore]: "展开",
	[Key.codeCollapsibleShowLess]: "收起",
	[Key.codeCollapsibleExpanded]: "代码块已展开",
	[Key.codeCollapsibleCollapsed]: "代码块已折叠",

	// 沉浸阅读
	[Key.immersiveReading]: "沉浸阅读",
	[Key.enterImmersiveReading]: "进入沉浸阅读",
	[Key.exitImmersiveReading]: "退出沉浸阅读",
	[Key.tocExpand]: "展开目录",
	[Key.tocCollapse]: "收起目录",
};
