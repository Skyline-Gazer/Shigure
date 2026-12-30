import { execFileSync } from "node:child_process";
import {
	readFileSync, writeFileSync, renameSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync,
} from "node:fs";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { modules } from "./theme-sections.mjs";

const [root] = process.argv.slice(2);
if (!root || process.argv.length !== 3) {
	throw new Error("Usage: node scripts/prepare-site.mjs <site-directory>");
}
const site = realpathSync(root);
const theme = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const output = join(site, ".shigure");
if (site === theme || site.startsWith(theme + sep)) {
	throw new Error("Use a separate site directory");
}

function copy(source, target) {
	const stat = lstatSync(source);
	if (stat.isDirectory()) {
		mkdirSync(target, { recursive: true });
		for (const name of readdirSync(source)) {
			if (name !== ".git") copy(join(source, name), join(target, name));
		}
	} else if (stat.isFile()) {
		mkdirSync(dirname(target), { recursive: true });
		copyFileSync(source, target);
	} else {
		throw new Error("Unsupported file or symbolic link: " + source);
	}
}

for (const path of [
	"config/site.yaml",
	"config/profile.yaml",
	"content/spec/about.md",
	"content/posts",
]) {
	const stat = lstatSync(join(site, path));
	if (!(path === "content/posts" ? stat.isDirectory() : stat.isFile())) {
		throw new Error("Invalid site input: " + path);
	}
}

// Only tracked theme files. Never copy dependencies, local secrets or build caches.
const files = execFileSync("git", ["ls-files", "-z", "--cached"], {
	cwd: theme, encoding: "utf8",
}).split("\0").filter(Boolean);
if (!files.includes("astro.config.mjs")) throw new Error("Missing Shigure checkout");
mkdirSync(output);
for (const path of files) {
	if (/^(content\/|data\/|\.github\/|\.env|\.dev\.vars|wrangler[.]|vercel[.]json|\.pages[.]yml)/.test(path)) continue;
	const source = join(theme, path);
	if (!lstatSync(source).isFile()) throw new Error("Expected a tracked file: " + path);
	copy(source, join(output, path));
}
for (const path of ["config", "content", "data", "public", "wrangler.jsonc"]) {
	const source = join(site, path);
	if (existsSync(source)) copy(source, join(output, path));
}
mkdirSync(join(output, "content/projects"), { recursive: true });
if (existsSync(join(output, "config/theme.yaml"))) {
	for (const name of Object.values(modules)) {
		const stem = join(output, "src/config", name);
		renameSync(stem + ".ts", stem + ".defaults.ts");
		writeFileSync(stem + ".ts", 'export * from "./' + name + '.defaults";\n');
	}
	writeFileSync(join(output, ".standalone-site"), "");
	const manifest = join(output, "package.json");
	const pkg = JSON.parse(readFileSync(manifest, "utf8"));
	for (const command of ["build", "dev", "start"]) {
		pkg.scripts[command] = "node scripts/compile-theme.mjs && " + pkg.scripts[command];
	}
	writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
}
console.log("Prepared site in " + output);
