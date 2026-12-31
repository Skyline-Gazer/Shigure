import { execFileSync } from "node:child_process";
import {
	copyFileSync,
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { modules } from "./theme-sections.mjs";

const THEME_SKIP =
	/^(content\/|data\/|exampleSite\/|\.github\/|\.env|\.dev\.vars|wrangler[.]|vercel[.]json|\.pages[.]yml)/;
const MANIFEST_NAME = ".standalone-sync.json";
const OVERLAY_DIRS = ["config", "content", "data", "public"];
const REQUIRED_SITE_PATHS = [
	"config/site.yaml",
	"config/profile.yaml",
	"content/spec/about.md",
	"content/posts",
];

export function resolveSitePaths(siteArg) {
	const theme = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
	if (!siteArg) {
		throw new Error("Missing site directory argument");
	}
	const site = realpathSync(siteArg);
	const output = join(site, ".shigure");
	const exampleSite = join(theme, "exampleSite");
	if (site === theme) {
		throw new Error("Use a separate site directory");
	}
	if (site.startsWith(theme + sep)) {
		const allowed = site === exampleSite || site.startsWith(exampleSite + sep);
		if (!allowed) {
			throw new Error("Use a separate site directory");
		}
	}
	return { site, theme, output };
}

export function validateSiteInputs(site) {
	for (const path of REQUIRED_SITE_PATHS) {
		const full = join(site, path);
		if (!existsSync(full)) throw new Error("Invalid site input: " + path);
		const stat = lstatSync(full);
		if (!(path === "content/posts" ? stat.isDirectory() : stat.isFile())) {
			throw new Error("Invalid site input: " + path);
		}
	}
}

function fileContentMatches(source, target) {
	const s = lstatSync(source);
	const t = lstatSync(target);
	if (!t.isFile() || s.size !== t.size) return false;
	return readFileSync(source).equals(readFileSync(target));
}

function copyFileIfChanged(source, target) {
	const stat = lstatSync(source);
	if (!stat.isFile()) throw new Error("Expected a file: " + source);
	if (existsSync(target) && fileContentMatches(source, target)) return false;
	mkdirSync(dirname(target), { recursive: true });
	copyFileSync(source, target);
	utimesSync(target, stat.atime, stat.mtime);
	return true;
}

function copyEntry(source, target) {
	const stat = lstatSync(source);
	if (stat.isDirectory()) {
		mkdirSync(target, { recursive: true });
		for (const name of readdirSync(source)) {
			if (name !== ".git") copyEntry(join(source, name), join(target, name));
		}
	} else if (stat.isFile()) {
		copyFileIfChanged(source, target);
	} else {
		throw new Error("Unsupported file or symbolic link: " + source);
	}
}

function copyThemeFile(source, target) {
	if (!lstatSync(source).isFile())
		throw new Error("Expected a tracked file: " + source);
	copyFileIfChanged(source, target);
}

function walkFiles(dir, base = "") {
	const results = [];
	if (!existsSync(dir)) return results;
	for (const name of readdirSync(dir)) {
		const rel = base ? base + "/" + name : name;
		const full = join(dir, name);
		const stat = lstatSync(full);
		if (stat.isDirectory()) {
			results.push(...walkFiles(full, rel));
		} else if (stat.isFile()) {
			results.push(rel);
		}
	}
	return results;
}

export function getThemeFileList(theme) {
	const files = execFileSync("git", ["ls-files", "-z", "--cached"], {
		cwd: theme,
		encoding: "utf8",
	})
		.split("\0")
		.filter(Boolean);
	if (!files.includes("astro.config.mjs"))
		throw new Error("Missing Shigure checkout");
	return files.filter(
		(path) => !THEME_SKIP.test(path) && !path.startsWith("exampleSite/"),
	);
}

export function getThemeRevision(theme) {
	return execFileSync("git", ["rev-parse", "HEAD"], {
		cwd: theme,
		encoding: "utf8",
	}).trim();
}

export function collectOverlayFiles(site) {
	const paths = [];
	for (const dir of OVERLAY_DIRS) {
		const root = join(site, dir);
		for (const rel of walkFiles(root)) paths.push(dir + "/" + rel);
	}
	const wrangler = join(site, "wrangler.jsonc");
	if (existsSync(wrangler) && lstatSync(wrangler).isFile())
		paths.push("wrangler.jsonc");
	return paths.sort();
}

function readManifest(output) {
	const path = join(output, MANIFEST_NAME);
	if (!existsSync(path)) return null;
	return JSON.parse(readFileSync(path, "utf8"));
}

function writeManifest(output, data) {
	writeFileSync(
		join(output, MANIFEST_NAME),
		JSON.stringify(data, null, 2) + "\n",
	);
}

function removePreparedPath(output, relPath) {
	const full = join(output, relPath);
	if (!existsSync(full)) return;
	rmSync(full, { recursive: true, force: true });
}

function patchPreparedPackageJson(output) {
	const manifest = join(output, "package.json");
	const pkg = JSON.parse(readFileSync(manifest, "utf8"));
	const themeBuild = pkg.scripts?.["build:theme"];
	if (themeBuild) {
		pkg.scripts.build = themeBuild;
	}
	for (const [name, fallback] of [
		["dev", "astro dev"],
		["start", "astro dev"],
		["check", "astro check"],
		["preview", "astro preview"],
	]) {
		const script = pkg.scripts?.[name] ?? "";
		if (script.includes("scripts/site/")) {
			pkg.scripts[name] = fallback;
		}
	}
	writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
}

function applyStandaloneThemeLayer(output) {
	if (!existsSync(join(output, "config/theme.yaml"))) return false;
	for (const name of Object.values(modules)) {
		const stem = join(output, "src/config", name);
		const defaultsPath = stem + ".defaults.ts";
		const stubPath = stem + ".ts";
		if (!existsSync(defaultsPath) && existsSync(stubPath)) {
			renameSync(stubPath, defaultsPath);
		}
		if (!existsSync(stubPath)) {
			writeFileSync(stubPath, 'export * from "./' + name + '.defaults";\n');
		}
	}
	writeFileSync(join(output, ".standalone-site"), "");
	const manifest = join(output, "package.json");
	const pkg = JSON.parse(readFileSync(manifest, "utf8"));
	const prefix = "node scripts/compile-theme.mjs && ";
	for (const command of ["build", "dev", "start"]) {
		const script = pkg.scripts[command] ?? "";
		pkg.scripts[command] = script.startsWith(prefix) ? script : prefix + script;
	}
	writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
	return true;
}

function removeStale(output, previous, currentThemeFiles, currentOverlayFiles) {
	if (!previous) return;
	const themeSet = new Set(currentThemeFiles);
	const overlaySet = new Set(currentOverlayFiles);
	for (const path of previous.themeFiles ?? []) {
		if (!themeSet.has(path) && !overlaySet.has(path))
			removePreparedPath(output, path);
	}
	for (const path of previous.overlayFiles ?? []) {
		if (!overlaySet.has(path)) removePreparedPath(output, path);
	}
}

function removeStaleOverlay(output, previousOverlayFiles, currentOverlayFiles) {
	if (!previousOverlayFiles) return;
	const overlaySet = new Set(currentOverlayFiles);
	for (const path of previousOverlayFiles) {
		if (!overlaySet.has(path)) removePreparedPath(output, path);
	}
}

function syncThemeFileToPrepared(
	theme,
	output,
	path,
	standaloneTheme,
	themeConfigNames,
) {
	const configMatch = /^src\/config\/(.+)\.ts$/.exec(path);
	if (standaloneTheme && configMatch && themeConfigNames.has(configMatch[1])) {
		copyThemeFile(
			join(theme, path),
			join(output, "src/config", configMatch[1] + ".defaults.ts"),
		);
		return;
	}
	copyThemeFile(join(theme, path), join(output, path));
}

function syncOverlayPath(site, output, relPath) {
	const source = join(site, relPath);
	if (!existsSync(source)) {
		removePreparedPath(output, relPath);
		return;
	}
	copyEntry(source, join(output, relPath));
}

/**
 * Idempotent prepare/sync into `.shigure` only. Never modifies site or theme checkouts.
 * @param {{ overlayPaths?: string[] }} [options]
 *   overlayPaths — incremental overlay sync (content/public/config/data/wrangler); full theme sync when omitted or when theme revision changed.
 */
export function syncPreparedSite(siteArg, options = {}) {
	const { site, theme, output } = resolveSitePaths(siteArg);
	validateSiteInputs(site);

	const previous = existsSync(output) ? readManifest(output) : null;
	mkdirSync(output, { recursive: true });

	const themeRev = getThemeRevision(theme);
	const themeRevChanged = !previous?.themeRev || previous.themeRev !== themeRev;
	const overlayPaths = options.overlayPaths?.filter(Boolean);

	if (overlayPaths?.length && previous && !themeRevChanged) {
		for (const rel of overlayPaths) syncOverlayPath(site, output, rel);
		const overlayFiles = collectOverlayFiles(site);
		removeStaleOverlay(output, previous.overlayFiles, overlayFiles);
		writeManifest(output, { ...previous, overlayFiles });
		return {
			site,
			theme,
			output,
			hasThemeYaml: previous.hasThemeYaml ?? false,
		};
	}

	const themeFiles = getThemeFileList(theme);
	const overlayFiles = collectOverlayFiles(site);
	const siteThemeYaml = join(site, "config/theme.yaml");
	const standaloneTheme =
		existsSync(siteThemeYaml) && lstatSync(siteThemeYaml).isFile();
	const themeConfigNames = new Set(Object.values(modules));

	for (const path of themeFiles) {
		syncThemeFileToPrepared(
			theme,
			output,
			path,
			standaloneTheme,
			themeConfigNames,
		);
	}
	for (const path of overlayFiles) {
		syncOverlayPath(site, output, path);
	}
	mkdirSync(join(output, "content/projects"), { recursive: true });

	removeStale(output, previous, themeFiles, overlayFiles);

	patchPreparedPackageJson(output);
	const hasThemeYaml = applyStandaloneThemeLayer(output);
	writeManifest(output, {
		themeRev,
		themeFiles,
		overlayFiles,
		hasThemeYaml,
	});

	return { site, theme, output, hasThemeYaml };
}

export function cleanPreparedSite(siteArg) {
	const { site, output } = resolveSitePaths(siteArg);
	if (!existsSync(output)) return;
	rmSync(output, { recursive: true, force: true });
}

/** Relative path from site root when `filename` is reported by fs.watch. */
export function relSitePath(site, watchedRoot, filename) {
	if (!filename) return null;
	const abs = join(watchedRoot, filename);
	try {
		return relative(site, abs).split(sep).join("/");
	} catch {
		return null;
	}
}
