import browserConfigJson from "@/constants/browser-config.json" with {
	type: "json",
};
import type {
	BackgroundWallpaperConfig,
	DisplaySettingsConfig,
	ExpressiveCodeConfig,
	ProfileConfig,
	SidebarLayoutConfig,
	SiteConfig,
} from "@/types/config";
import type { NavbarMode } from "@/types/siteConfig";

type BrowserConfigPayload = {
	version: number;
	siteConfig: Pick<
		SiteConfig,
		| "lang"
		| "title"
		| "site_url"
		| "themeColor"
		| "pages"
		| "card"
		| "postListLayout"
		| "navbar"
	> & {
		post: Pick<NonNullable<SiteConfig["post"]>, "immersiveReading">;
	};
	profileConfig: Pick<ProfileConfig, "name">;
	backgroundWallpaper: BackgroundWallpaperConfig;
	displaySettingsConfig: DisplaySettingsConfig;
	expressiveCodeConfig: Pick<ExpressiveCodeConfig, "lightTheme" | "darkTheme">;
	navbarMode: NavbarMode;
	sidebarLayoutConfig: SidebarLayoutConfig;
};

const payload = browserConfigJson as BrowserConfigPayload;

/** Browser / island runtime config (JSON snapshot from build-time YAML). */
export const siteConfig: BrowserConfigPayload["siteConfig"] =
	payload.siteConfig;
export const profileConfig: BrowserConfigPayload["profileConfig"] =
	payload.profileConfig;
export const backgroundWallpaper: BackgroundWallpaperConfig =
	payload.backgroundWallpaper;
export const displaySettingsConfig: DisplaySettingsConfig =
	payload.displaySettingsConfig;
export const expressiveCodeConfig: BrowserConfigPayload["expressiveCodeConfig"] =
	payload.expressiveCodeConfig;
export const navbarMode: NavbarMode = payload.navbarMode;
export const sidebarLayoutConfig: SidebarLayoutConfig =
	payload.sidebarLayoutConfig;
