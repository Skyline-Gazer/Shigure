/**
 * Two independent clean Astro builds: RSS GUIDs, Giscus thread paths, and stable IDs
 * must match between runs (build output identity, not only identity YAML bytes).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");

function rim(distOnly: boolean) {
	const targets = distOnly ? [DIST] : [DIST, path.join(ROOT, ".astro")];
	for (const dir of targets) {
		if (fs.existsSync(dir)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	}
}

function runBuild() {
	rim(false);
	execSync("pnpm exec tsx scripts/validate-content.ts", {
		cwd: ROOT,
		stdio: "inherit",
	});
	execSync("pnpm exec astro build --force", {
		cwd: ROOT,
		stdio: "inherit",
		env: { ...process.env },
	});
	return collectIdentitySignals(DIST);
}

function collectRssGuids(distDir: string): string[] {
	const rssPath = path.join(distDir, "rss.xml");
	const xml = fs.readFileSync(rssPath, "utf8");
	const guids: string[] = [];
	for (const match of xml.matchAll(/<guid([^>]*)>([^<]+)<\/guid>/g)) {
		const attrs = match[1] ?? "";
		const value = match[2]?.trim() ?? "";
		guids.push(`${attrs}|${value}`);
	}
	return guids.sort();
}

function walkHtmlFiles(dir: string, out: string[] = []): string[] {
	if (!fs.existsSync(dir)) return out;
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === "pagefind") continue;
			walkHtmlFiles(full, out);
		} else if (entry.name.endsWith(".html")) {
			out.push(full);
		}
	}
	return out;
}

function collectCommentThreadTerms(distDir: string): string[] {
	const terms = new Set<string>();
	for (const file of walkHtmlFiles(distDir)) {
		const html = fs.readFileSync(file, "utf8");
		for (const match of html.matchAll(
			/\bterm=(['"])(\/posts\/_thread\/[^'"]+)\1/g,
		)) {
			terms.add(match[2] ?? "");
		}
		for (const match of html.matchAll(
			/term=\{["'](\/posts\/_thread\/[^"']+)["']\}/g,
		)) {
			terms.add(match[1] ?? "");
		}
	}
	return [...terms].sort();
}

function collectIdentitySignals(distDir: string) {
	return {
		guids: collectRssGuids(distDir),
		threadTerms: collectCommentThreadTerms(distDir),
	};
}

function assertEqual<T>(label: string, a: T, b: T) {
	const sa = JSON.stringify(a);
	const sb = JSON.stringify(b);
	if (sa !== sb) {
		throw new Error(
			`Build identity mismatch for ${label}:\nfirst=${sa.slice(0, 500)}\nsecond=${sb.slice(0, 500)}`,
		);
	}
}

function main() {
	console.log("=== Identity build output (two clean builds) ===\n");
	const first = runBuild();
	const second = runBuild();
	assertEqual("RSS guids", first.guids, second.guids);
	assertEqual("comment thread terms", first.threadTerms, second.threadTerms);
	if (first.guids.length === 0) {
		throw new Error("No RSS <guid> values found in dist/rss.xml");
	}
	console.log(
		`Identity stable: ${first.guids.length} RSS guids, ${first.threadTerms.length} comment thread paths`,
	);
}

main();
