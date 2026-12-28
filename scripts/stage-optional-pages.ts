import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAGING_DIR = path.join(ROOT, ".optional-pages-staging");
const DISABLED_SUFFIX = ".astro.disabled";

export type StagePlanEntry = {
	relativePath: string;
	stagedPath: string;
	enabled: boolean;
};

async function loadSiteConfig() {
	const configUrl = pathToFileURL(
		path.join(ROOT, "src/config/siteConfig.ts"),
	).href;
	const { siteConfig } = await import(configUrl);
	return siteConfig;
}

async function loadPageFileMap() {
	const modUrl = pathToFileURL(
		path.join(ROOT, "src/utils/optional-features.ts"),
	).href;
	const { ROOT_OPTIONAL_PAGE_FILES } = await import(modUrl);
	return ROOT_OPTIONAL_PAGE_FILES;
}

export async function planOptionalRootPages(): Promise<StagePlanEntry[]> {
	const siteConfig = await loadSiteConfig();
	const files = await loadPageFileMap();
	return files.map(
		({
			relativePath,
			pageKey,
		}: {
			relativePath: string;
			pageKey: keyof (typeof siteConfig)["pages"];
		}) => {
		const enabled = siteConfig.pages[pageKey] !== false;
			return {
				relativePath,
				stagedPath: path.join(
					STAGING_DIR,
					`${relativePath.replace(/\//g, "__")}${DISABLED_SUFFIX}`,
				),
				enabled,
			};
		},
	);
}

export async function stageOptionalRootPages(): Promise<StagePlanEntry[]> {
	const plan = await planOptionalRootPages();
	await fs.mkdir(STAGING_DIR, { recursive: true });
	for (const entry of plan) {
		const abs = path.join(ROOT, entry.relativePath);
		if (entry.enabled) {
			try {
				await fs.access(entry.stagedPath);
				await fs.rename(entry.stagedPath, abs);
			} catch {
				/* not staged */
			}
			continue;
		}
		try {
			await fs.access(abs);
		} catch {
			continue;
		}
		await fs.rename(abs, entry.stagedPath);
	}
	return plan;
}

export async function restoreOptionalRootPages(): Promise<void> {
	let names: string[];
	try {
		names = await fs.readdir(STAGING_DIR);
	} catch {
		return;
	}
	for (const name of names) {
		if (!name.endsWith(DISABLED_SUFFIX)) continue;
		const staged = path.join(STAGING_DIR, name);
		const rel = name
			.slice(0, -DISABLED_SUFFIX.length)
			.replace(/__/g, "/");
		const target = path.join(ROOT, rel);
		try {
			await fs.access(target);
		} catch {
			await fs.rename(staged, target);
		}
	}
}

async function main() {
	const cmd = process.argv[2];
	if (cmd === "stage") {
		const plan = await stageOptionalRootPages();
		const omitted = plan.filter((p) => !p.enabled).map((p) => p.relativePath);
		if (omitted.length > 0) {
			console.log(`[optional-pages] Omitted from build: ${omitted.join(", ")}`);
		}
		return;
	}
	if (cmd === "restore") {
		await restoreOptionalRootPages();
		console.log("[optional-pages] Restored staged page sources");
		return;
	}
	console.error("Usage: stage-optional-pages.ts <stage|restore>");
	process.exit(1);
}

const isMain =
	process.argv[1] &&
	fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMain) {
	main().catch((err) => {
		console.error(err);
		process.exit(1);
	});
}