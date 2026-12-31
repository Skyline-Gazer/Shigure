import Key from "../i18nKey";
import type { Translation } from "../translation";

export const en: Translation = {
	[Key.home]: "Home",
	[Key.about]: "About",
	[Key.archive]: "Archive",
	[Key.search]: "Search",
	[Key.searchNoResults]: "No results found.",
	[Key.searchRetry]: "Retry",
	[Key.searchUnavailable]:
		"Search is temporarily unavailable. Try again later.",
	[Key.searchTypeSomething]: "Search posts...",
	[Key.searchLoading]: "Searching...",
	[Key.searchContent]: "Content",
	[Key.searchViewMore]: "Show more results ({count} more)",
	[Key.other]: "Other",

	// Navbar menu groups
	[Key.navArticles]: "Posts",
	[Key.navSocial]: "Social",
	[Key.navMine]: "Collections",
	[Key.navAbout]: "About",
	[Key.navLinks]: "Links",
	[Key.all]: "All",

	[Key.tags]: "Tags",
	[Key.categories]: "Categories",
	[Key.allCategories]: "All categories",
	[Key.allTags]: "All tags",
	[Key.allSeries]: "All series",
	[Key.recentPosts]: "Recent posts",
	[Key.postList]: "Post list",
	[Key.tableOfContents]: "Table of contents",
	[Key.backToTop]: "Back to top",
	[Key.scrollToComments]: "Scroll to comments",
	[Key.tocEmpty]: "No table of contents on this page",

	[Key.comments]: "Comments",
	[Key.commentSection]: "Comments",
	[Key.commentSubtitle]: "Share your thoughts and join the discussion.",
	[Key.commentNotConfigured]: "Comments are not configured.",

	[Key.friends]: "Friends",
	[Key.friendsDescription]: "Blogs and sites from friends worth visiting.",
	[Key.searchFriends]: "Search friends...",
	[Key.friendsEmpty]: "No friends yet.",

	// Project showcase
	[Key.projects]: "Projects",
	[Key.projectsDescription]: "Projects I've built and maintained.",
	[Key.projectDetails]: "View details",
	[Key.projectBack]: "Back to projects",
	[Key.projectEmpty]: "No projects yet.",
	[Key.projectSearch]: "Search projects",
	[Key.projectStatusPlanning]: "Planning",
	[Key.projectStatusDeveloping]: "In progress",
	[Key.projectStatusActive]: "Active",
	[Key.projectStatusPublished]: "Published",
	[Key.projectStatusArchived]: "Archived",

	[Key.uncategorized]: "Uncategorized",
	[Key.noTags]: "No tags",

	[Key.wordCount]: "word",
	[Key.wordsCount]: "words",
	[Key.minuteCount]: "minute",
	[Key.minutesCount]: "minutes",
	[Key.postCount]: "post",
	[Key.postsCount]: "posts",
	[Key.tagsCount]: "tags",
	[Key.noData]: "No data yet",

	[Key.themeColor]: "Theme color",
	[Key.displaySettingsLanguage]: "Language",
	[Key.settingsResetToDefault]: "Reset to default",
	[Key.navMobileMenu]: "Navigation menu",
	[Key.navMobileMenuClose]: "Close menu",
	[Key.navDisplaySettings]: "Display settings",
	[Key.navMenuButton]: "Menu",
	[Key.navSearchPanel]: "Search",
	[Key.navThemeMode]: "Light and dark mode",
	[Key.navGoToAbout]: "Go to about page",
	[Key.navTabs]: "Tabs",
	[Key.advertisementClose]: "Close",
	[Key.shareGeneratePoster]: "Generate share poster",

	[Key.lightMode]: "Light",
	[Key.darkMode]: "Dark",
	[Key.systemMode]: "System",

	[Key.more]: "More",
	[Key.collapse]: "Collapse",

	[Key.author]: "Author",
	[Key.publishedAt]: "Published",
	[Key.updatedAt]: "Updated",
	[Key.readTime]: "Read time",
	[Key.license]: "License",
	[Key.bangumi]: "Bangumi",

	// Bangumi filter and status
	[Key.bangumiSubtitle]: "My Bangumi collection",
	[Key.bangumiFilterAll]: "All",
	[Key.bangumiFilterWatched]: "Watched",
	[Key.bangumiFilterWatching]: "Watching",
	[Key.bangumiFilterWish]: "Plan to watch",
	[Key.bangumiFilterOnHold]: "On hold",
	[Key.bangumiFilterDropped]: "Dropped",
	[Key.bangumiFilterGamePlayed]: "Played",
	[Key.bangumiFilterGamePlaying]: "Playing",
	[Key.bangumiFilterGameWish]: "Plan to play",
	[Key.bangumiFilterBookRead]: "Read",
	[Key.bangumiFilterBookReading]: "Reading",
	[Key.bangumiFilterBookWish]: "Plan to read",
	[Key.bangumiFilterMusicListened]: "Listened",
	[Key.bangumiFilterMusicListening]: "Listening",
	[Key.bangumiFilterMusicWish]: "Plan to listen",
	[Key.bangumiStatusWish]: "Plan to watch",
	[Key.bangumiStatusWatched]: "Watched",
	[Key.bangumiStatusWatching]: "Watching",
	[Key.bangumiEpisodeProgress]: "Ep. {count}",
	[Key.bangumiEpisodesWatched]: "Watched: {count}",
	[Key.bangumiStatusOnHold]: "On hold",
	[Key.bangumiStatusDropped]: "Dropped",
	[Key.bangumiStatusGameWish]: "Plan to play",
	[Key.bangumiStatusGamePlayed]: "Played",
	[Key.bangumiStatusGamePlaying]: "Playing",
	[Key.bangumiStatusBookWish]: "Plan to read",
	[Key.bangumiStatusBookRead]: "Read",
	[Key.bangumiStatusBookReading]: "Reading",
	[Key.bangumiStatusMusicWish]: "Plan to listen",
	[Key.bangumiStatusMusicListened]: "Listened",
	[Key.bangumiStatusMusicListening]: "Listening",
	[Key.bangumiStatusUnknown]: "Unknown",
	[Key.bangumiNoData]: "No data",
	[Key.bangumiNoDataDescription]: "No items in this category.",
	[Key.bangumiEmpty]: "No data",
	[Key.bangumiEmptyReason]:
		"Possible causes: username not found, network error, or API rate limit.",
	[Key.bangumiFetchError]: "Couldn't load Bangumi data",
	[Key.bangumiFetchErrorDesc]:
		"Unable to load collections from the Bangumi gateway. Refresh and try again later.",
	[Key.bangumiNotConfigured]: "Bangumi user ID not configured",
	[Key.bangumiNotConfiguredDesc]:
		"Set your Bangumi user ID in site configuration to enable this page.",

	// Bangumi categories
	[Key.bangumiCategoryBook]: "Books",
	[Key.bangumiCategoryAnime]: "Anime",
	[Key.bangumiCategoryMusic]: "Music",
	[Key.bangumiCategoryGame]: "Games",
	[Key.bangumiCategoryReal]: "Live action",

	// Bangumi data update
	[Key.bangumiLastUpdated]: "Last updated",

	// MyAnimeList
	[Key.mal]: "MyAnimeList",
	[Key.malSubtitle]: "My MyAnimeList collection",
	[Key.malCategoryAnime]: "Anime",
	[Key.malCategoryManga]: "Manga",
	[Key.malFilterAll]: "All",
	[Key.malStatusWatching]: "Watching",
	[Key.malStatusReading]: "Reading",
	[Key.malStatusCompleted]: "Completed",
	[Key.malStatusOnHold]: "On hold",
	[Key.malStatusDropped]: "Dropped",
	[Key.malStatusPlanToWatch]: "Plan to watch",
	[Key.malStatusPlanToRead]: "Plan to read",
	[Key.malNoData]: "No data",
	[Key.malNoDataDescription]: "No items in this category.",
	[Key.malEmpty]: "No data",
	[Key.malEmptyReason]:
		"Possible causes: username not found, private list, invalid Client ID, or network error.",
	[Key.malFetchError]: "Couldn't load MyAnimeList data",
	[Key.malFetchErrorDesc]:
		"Failed to fetch data from the MyAnimeList API during build. Check your username and Client ID, and ensure the list is public.",
	[Key.malNotConfigured]: "MyAnimeList not configured",
	[Key.malNotConfiguredDesc]:
		"Add your MyAnimeList username and Client ID in site configuration. Your list must be public.",
	[Key.malLastUpdated]: "Last updated",
	[Key.malSeasonWinter]: "Winter",
	[Key.malSeasonSpring]: "Spring",
	[Key.malSeasonSummer]: "Summer",
	[Key.malSeasonFall]: "Fall",

	// Pagination
	[Key.paginationPrev]: "Previous",
	[Key.paginationNext]: "Next",
	[Key.paginationPage]: "Page",
	[Key.paginationJump]: "Go to page",

	// 404 Page
	[Key.notFound]: "404",
	[Key.notFoundTitle]: "Page not found",
	[Key.notFoundDescription]:
		"The page you're looking for doesn't exist or has been moved.",
	[Key.backToHome]: "Back to home",

	// RSS Page
	[Key.rss]: "RSS feed",
	[Key.rssDescription]: "Subscribe for the latest updates",
	[Key.rssSubtitle]:
		"Subscribe via RSS to get the latest posts as soon as they're published.",
	[Key.rssLink]: "RSS link",
	[Key.rssCopyToReader]: "Copy this link into your RSS reader",
	[Key.rssCopyLink]: "Copy link",
	[Key.rssLatestPosts]: "Latest posts",
	[Key.rssWhatIsRSS]: "What is RSS?",
	[Key.rssWhatIsRSSDescription]:
		"RSS (Really Simple Syndication) is a standard format for following frequently updated sites. With RSS, you can:",
	[Key.rssBenefit1]: "Get new posts automatically without checking the site",
	[Key.rssBenefit2]: "Follow multiple sites in one reader",
	[Key.rssBenefit3]: "Stay up to date without missing new posts",
	[Key.rssBenefit4]: "Read in a clean, ad-free interface",
	[Key.rssHowToUse]:
		"Use Feedly, Inoreader, or any RSS reader to subscribe to this site.",
	[Key.rssCopied]: "RSS link copied",
	[Key.rssCopyFailed]: "Couldn't copy. Copy the link manually.",

	// Last Modified Time Card
	[Key.lastModifiedPrefix]: "Last updated on ",
	[Key.lastModifiedOutdated]: "Some content may be outdated",
	[Key.lastModifiedDaysAgo]: "{days} days ago",
	[Key.year]: "year",
	[Key.month]: "month",
	[Key.day]: "day",
	[Key.hour]: "hour",
	[Key.minute]: "minute",
	[Key.second]: "second",

	// Page Views Statistics
	[Key.pageViews]: "Views",
	[Key.pageViewsLoading]: "Loading...",

	// Pinned
	[Key.pinned]: "Pinned",

	// Article language & translation notice (Chrome-style)
	[Key.articleLangNoticeLabel]: "Article language",
	[Key.articleLangAvailable]: "Also available in other languages",
	[Key.articleLangMismatch]:
		"Written in {language}. No translation in your current language yet.",
	[Key.articleLangHasTranslation]:
		"Originally written in {original}. Available in {target}.",
	[Key.articleLangReadingTranslation]:
		"Reading {current} translation (Original: {original})",
	[Key.articleLangSwitchTo]: "Read in {language}",
	[Key.articleLangViewOriginal]: "View original ({language})",
	[Key.articleLangOtherVersions]: "Other languages:",

	// Accessibility labels
	[Key.viewCategoryPosts]: "View all posts in {category}",
	[Key.viewTagPosts]: "View all posts tagged {tag}",

	// Related Posts
	[Key.relatedPosts]: "Related posts",
	[Key.randomPosts]: "Random posts",
	[Key.smartRecommend]: "Smart",
	[Key.randomRecommend]: "Random",
	[Key.noRelatedPosts]: "No related posts",
	[Key.noRandomPosts]: "No random posts",

	// Article Series
	[Key.series]: "Series",
	[Key.seriesPartOf]: "Part of series",
	[Key.seriesPart]: "Part {n}",
	[Key.seriesThisArticle]: "This article",
	[Key.noSeries]: "No series yet",

	// Wallpaper Mode
	[Key.wallpaperMode]: "Wallpaper mode",
	[Key.wallpaperBannerMode]: "Banner wallpaper",
	[Key.wallpaperFullscreenMode]: "Fullscreen wallpaper",
	[Key.fullscreenLayout]: "Fullscreen layout",
	[Key.fullscreenClassicLayout]: "Classic",
	[Key.fullscreenHeroLayout]: "Hero",
	[Key.wallpaperOverlayMode]: "Overlay",
	[Key.wallpaperNoneMode]: "Solid background",

	// Wallpaper Settings
	[Key.wallpaperSettings]: "Wallpaper settings",
	[Key.wallpaperTitle]: "Home wallpaper title",
	[Key.wallpaperCarousel]: "Wallpaper carousel",
	[Key.gradientTransition]: "Gradient transition",

	[Key.overlaySettings]: "Transparency settings",
	[Key.overlayOpacity]: "Wallpaper opacity",
	[Key.overlayBlur]: "Background blur",
	[Key.overlayCardOpacity]: "Card opacity",

	// Settings Panel Tabs
	[Key.settingsTabAppearance]: "Appearance",
	[Key.settingsTabWallpaper]: "Wallpaper",

	// Card Style
	[Key.cardSettings]: "Card style",
	[Key.cardBorder]: "Card border and shadow",
	[Key.cardFollowTheme]: "Match theme color",

	// Post List Layout
	[Key.postListLayout]: "Post list layout",
	[Key.postListLayoutList]: "List",
	[Key.postListLayoutGrid]: "Grid",

	// Sponsor Page
	[Key.sponsor]: "Sponsor",
	[Key.sponsorTitle]: "Support my work",
	[Key.sponsorDescription]:
		"If you find this content helpful, you can support my work below.",
	[Key.sponsorList]: "Sponsors",
	[Key.sponsorEmpty]: "No sponsors yet",
	[Key.scanToSponsor]: "Scan to sponsor",
	[Key.sponsorGoTo]: "Sponsor",
	[Key.sponsorButton]: "Support and share",
	[Key.sponsorButtonText]:
		"Find this post helpful? Share it or show your support.",

	[Key.shareOnSocial]: "Share post",
	[Key.shareOnSocialDescription]:
		"Find this post helpful? Share it with others.",

	// Site Statistics
	[Key.siteStats]: "Site statistics",
	[Key.siteStatsPostCount]: "Posts",
	[Key.siteStatsCategoryCount]: "Categories",
	[Key.siteStatsTagCount]: "Tags",
	[Key.siteStatsTotalWords]: "Total words",
	[Key.siteStatsRunningDays]: "Running days",
	[Key.siteStatsLastUpdate]: "Last activity",
	[Key.siteStatsDaysAgo]: "{days} days ago",
	[Key.siteStatsDays]: "{days} days",
	[Key.today]: "Today",

	// Site Info
	[Key.siteInfo]: "Site info",
	[Key.siteInfoBuildTime]: "Build time",
	[Key.siteInfoBuildPlatform]: "Build platform",
	[Key.siteInfoBlogVersion]: "Blog version",
	[Key.siteInfoAstroVersion]: "Astro",
	[Key.siteInfoNodeVersion]: "Node",
	[Key.siteInfoPnpmVersion]: "pnpm",
	[Key.siteInfoSystem]: "System",
	[Key.siteInfoExpand]: "Show build info",
	[Key.siteInfoCollapse]: "Hide build info",
	[Key.siteInfoDomain]: "Domain",
	[Key.siteInfoLicense]: "License",

	[Key.advertisement]: "Advertisement",

	[Key.shareArticle]: "Share",
	[Key.generatingPoster]: "Generating poster...",
	[Key.copied]: "Copied",
	[Key.copyLink]: "Copy link",
	[Key.viewMarkdown]: "View Markdown",
	[Key.copyMarkdown]: "Copy Markdown",
	[Key.downloadMarkdown]: "Download",
	[Key.postAttachments]: "Attachments",
	[Key.savePoster]: "Save poster",
	[Key.scanToRead]: "Scan to read",

	// Code Block Collapsible Configuration
	[Key.codeCollapsibleShowMore]: "Show more",
	[Key.codeCollapsibleShowLess]: "Show less",
	[Key.codeCollapsibleExpanded]: "Code block expanded",
	[Key.codeCollapsibleCollapsed]: "Code block collapsed",

	// Immersive Reading
	[Key.immersiveReading]: "Immersive reading",
	[Key.enterImmersiveReading]: "Enter immersive reading",
	[Key.exitImmersiveReading]: "Exit immersive reading",
	[Key.tocExpand]: "Expand table of contents",
	[Key.tocCollapse]: "Collapse table of contents",
};
