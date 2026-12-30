import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
	backgroundWallpaper,
	displaySettingsConfig,
	expressiveCodeConfig,
	navbarMode,
	profileConfig,
	sidebarLayoutConfig,
	siteConfig,
} from "../src/config";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/constants/browser-config.json");

/** Serializable site slices consumed by Svelte islands (no Node/YAML at runtime). */
async function main() {
	const payload = {
		version: 1,
		siteConfig: {
			lang: siteConfig.lang,
			title: siteConfig.title,
			site_url: siteConfig.site_url,
			themeColor: siteConfig.themeColor,
			pages: siteConfig.pages,
			card: siteConfig.card,
			postListLayout: siteConfig.postListLayout,
			post: {
				immersiveReading: siteConfig.post.immersiveReading,
			},
			navbar: {
				logo: siteConfig.navbar.logo,
			},
		},
		profileConfig: {
			name: profileConfig.name,
		},
		backgroundWallpaper,
		displaySettingsConfig,
		expressiveCodeConfig: {
			lightTheme: expressiveCodeConfig.lightTheme,
			darkTheme: expressiveCodeConfig.darkTheme,
		},
		navbarMode,
		sidebarLayoutConfig,
	};
	await fs.writeFile(`${OUT}`, `${JSON.stringify(payload, null, "\t")}\n`);
	console.log(`[browser-config] Wrote ${OUT}`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
