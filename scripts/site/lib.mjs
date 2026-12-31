import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const themeScriptsDirPath = dirname(fileURLToPath(import.meta.url));

/** Theme repository root (parent of `scripts/site/`). */
export function getThemeRoot() {
	return join(themeScriptsDirPath, "../..");
}

/** Default in-repo example site path. */
export function defaultExampleSiteRoot() {
	return join(getThemeRoot(), "exampleSite");
}

/** In-repo exampleSite build (Vercel/Workers/CI), not a copied standalone site. */
export function isThemeRepoExampleSite(siteRoot) {
	return siteRoot === defaultExampleSiteRoot();
}

/** Same default origin as siteConfig when SITE_URL is unset (theme-root builds). */
export const THEME_REPO_BUILD_SITE_URL = "https://firefly.r7a.workers.dev";

/**
 * Site root: explicit arg, `SHIGURE_SITE_ROOT`, or cwd when it looks like a site.
 */
/**
 * Split `process.argv` tail for site scripts. Supports pnpm's `--` separator.
 * Forms: `[]`, `["--", …rest]`, `[siteDir]`, `[siteDir, "--", …rest]`, `[siteDir, …rest]`.
 */
export function parseSiteScriptArgv(argv) {
	if (argv.length === 0) {
		return { siteArg: undefined, rest: [] };
	}
	if (argv[0] === "--") {
		return { siteArg: undefined, rest: argv.slice(1) };
	}
	const sep = argv.indexOf("--");
	if (sep !== -1) {
		return {
			siteArg: sep === 0 ? undefined : argv[0],
			rest: argv.slice(sep + 1),
		};
	}
	return { siteArg: argv[0], rest: argv.slice(1) };
}

export function resolveSiteRoot(argvSite) {
	if (argvSite && argvSite !== "--") {
		return join(process.cwd(), argvSite);
	}
	if (process.env.SHIGURE_SITE_ROOT) {
		return resolve(process.env.SHIGURE_SITE_ROOT);
	}
	const cwd = process.cwd();
	if (existsSync(join(cwd, "config/site.yaml"))) return cwd;
	const example = defaultExampleSiteRoot();
	if (existsSync(join(example, "config/site.yaml"))) return example;
	throw new Error(
		"Pass a site directory or run from a site root (config/site.yaml).",
	);
}

/** Theme checkout used for prepare/dev/build (submodule or monorepo parent). */
export function resolveThemeRoot(siteRoot) {
	const submodule = join(siteRoot, "themes", "shigure");
	if (existsSync(join(submodule, "scripts", "prepare-site.mjs"))) {
		return submodule;
	}
	const themeRoot = getThemeRoot();
	if (existsSync(join(themeRoot, "scripts", "prepare-site.mjs"))) {
		return themeRoot;
	}
	throw new Error("Could not locate theme scripts (themes/shigure or parent repo).");
}

export function themeScriptsDir(siteRoot) {
	return join(resolveThemeRoot(siteRoot), "scripts");
}

export function preparedDir(siteRoot) {
	return join(siteRoot, ".shigure");
}

export function runNodeScript(scriptPath, argv, options = {}) {
	const result = spawnSync(process.execPath, [scriptPath, ...argv], {
		stdio: "inherit",
		shell: false,
		...options,
	});
	if (result.error) {
		console.error(result.error.message);
		process.exit(1);
	}
	if (result.status !== 0) {
		process.exit(result.status ?? 1);
	}
}

export function runThemeScript(siteRoot, scriptName, argv = []) {
	const scriptPath = join(themeScriptsDir(siteRoot), scriptName);
	runNodeScript(scriptPath, [siteRoot, ...argv], { cwd: siteRoot });
}

export function prepareSite(siteRoot) {
	runThemeScript(siteRoot, "prepare-site.mjs");
}

export function ensureShigureInstall(siteRoot) {
	const output = preparedDir(siteRoot);
	if (existsSync(join(output, "node_modules"))) {
		return;
	}
	const args = ["install", "--frozen-lockfile"];
	if (process.env.PNPM_STORE_DIR) {
		args.push("--store-dir", process.env.PNPM_STORE_DIR);
	}
	const result = spawnSync("pnpm", args, {
		cwd: output,
		stdio: "inherit",
		shell: false,
	});
	if (result.error) {
		console.error(result.error.message);
		process.exit(1);
	}
	if (result.status !== 0) {
		process.exit(result.status ?? 1);
	}
}

export function runPnpmInPrepared(siteRoot, scriptName, extraEnv = {}) {
	const result = spawnSync("pnpm", [scriptName], {
		cwd: preparedDir(siteRoot),
		stdio: "inherit",
		shell: false,
		env: { ...process.env, ...extraEnv },
	});
	if (result.error) {
		console.error(result.error.message);
		process.exit(1);
	}
	if (result.status !== 0) {
		process.exit(result.status ?? 1);
	}
}

export function runGit(themeDir, gitArgs) {
	const result = spawnSync("git", gitArgs, {
		cwd: themeDir,
		stdio: "inherit",
		shell: false,
	});
	if (result.error) {
		console.error(result.error.message);
		process.exit(1);
	}
	if (result.status !== 0) {
		process.exit(result.status ?? 1);
	}
}

/** Run git; return status without exiting (for optional fetch). */
export function runGitOptional(themeDir, gitArgs) {
	return spawnSync("git", gitArgs, {
		cwd: themeDir,
		stdio: "inherit",
		shell: false,
	});
}