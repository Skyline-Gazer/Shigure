import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptsDir = dirname(fileURLToPath(import.meta.url));

/** Site root is the directory that contains `scripts/` (the copied starter folder). */
export function getSiteRoot() {
	return join(scriptsDir, "..");
}

export function themeScriptsDir(siteRoot) {
	return join(siteRoot, "themes", "shigure", "scripts");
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

export function runThemeScript(siteRoot, scriptName) {
	const scriptPath = join(themeScriptsDir(siteRoot), scriptName);
	runNodeScript(scriptPath, [siteRoot], { cwd: siteRoot });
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