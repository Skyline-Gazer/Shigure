import { execSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import {
	assertMissingTranslationExportPolicy,
	assertNoCrossLocaleFakeTranslation,
	countExportPostRefs,
	pagefindIndexesMarkdownMirrorPath,
	sitemapIndexesMarkdownMirrors,
} from "../src/utils/export-acceptance-checks.ts";

const themeRoot = process.cwd();
const exampleSite = path.join(themeRoot, "exampleSite");
const distRoot = path.join(exampleSite, ".shigure", "dist");
const ZH_ONLY_TITLE = "ZH only export group";

const env = {
	...process.env,
	EXPORT_LOADER_INCLUDE_EXPORT_PREVIEW: "1",
	EXPORT_POSTS_ONLY_PREVIEW: "1",
	JOINT_LOADER_INCLUDE_JOINT_PREVIEW: "0",
	SHIGURE_SITE_ROOT: exampleSite,
	SITE_URL: process.env.SITE_URL ?? "https://example.com",
};

function run(cmd: string) {
	execSync(cmd, { cwd: themeRoot, env, stdio: "inherit" });
}

async function readText(rel: string) {
	return fs.readFile(path.join(distRoot, rel.replace(/^dist\//, "")), "utf8");
}

async function readOptional(rel: string): Promise<string | null> {
	try {
		return await readText(rel);
	} catch {
		return null;
	}
}

async function assertPagefindExcludesMdMirrors() {
	const pagefindDir = path.join(distRoot, "pagefind");
	let pagefindMeta = "";
	try {
		pagefindMeta = await fs.readFile(
			path.join(pagefindDir, "pagefind-entry.json"),
			"utf8",
		);
	} catch {
		const files = await fs.readdir(pagefindDir).catch(() => []);
		for (const name of files) {
			if (name.endsWith(".pf_meta")) {
				pagefindMeta += await fs.readFile(path.join(pagefindDir, name), "utf8");
			}
		}
	}
	if (pagefindIndexesMarkdownMirrorPath(pagefindMeta)) {
		throw new Error("pagefind indexed markdown mirror path");
	}

	async function scanPagefindDir(dir: string) {
		const entries = await fs
			.readdir(dir, { withFileTypes: true })
			.catch(() => []);
		for (const entry of entries) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				await scanPagefindDir(full);
				continue;
			}
			const text = await fs.readFile(full, "utf8").catch(() => "");
			if (
				text.includes("export-post-01.md") ||
				text.includes("/posts/rich-features.md")
			) {
				throw new Error(`pagefind asset indexes .md mirror: ${entry.name}`);
			}
		}
	}
	await scanPagefindDir(pagefindDir);
}

async function main() {
	console.log("=== Export / LLM / Markdown acceptance (#94 WP01–03) ===\n");
	run("npx tsx scripts/ensure-export-preview-fixtures.ts");
	run("npx tsx scripts/validate-content.ts");
	run("node scripts/site/build.mjs");

	const llms = await readText("dist/llms.txt");
	const bulkCount = countExportPostRefs(llms);
	if (bulkCount < 22) {
		throw new Error(
			`llms.txt lists ${bulkCount} export-post refs, expected >= 22`,
		);
	}

	const llmsFull = await readText("dist/llms-full.txt");
	if (!llmsFull.includes("Export bulk post 22")) {
		throw new Error("llms-full.txt missing bulk post 22");
	}

	const enLlms = await readText("dist/en/llms.txt");
	const enLlmsFull = await readText("dist/en/llms-full.txt");
	if (enLlms.includes("Export bulk post")) {
		throw new Error("en/llms.txt must not list default-language bulk fixtures");
	}
	if (enLlmsFull.includes("Export bulk post 22")) {
		throw new Error("en/llms-full.txt must not include ZH-only bulk bodies");
	}
	if (!enLlmsFull.includes("Rich EN only body")) {
		throw new Error("en/llms-full.txt missing EN translation body");
	}

	assertMissingTranslationExportPolicy({
		defaultLlms: llms,
		enLlms,
		zhOnlyTitle: ZH_ONLY_TITLE,
	});

	const enRichMd =
		(await readOptional("dist/en/posts/rich-features.md")) ??
		(await readOptional("dist/en/posts/indexen.md")) ??
		"";
	if (!enRichMd) {
		throw new Error(
			"Missing localized EN markdown mirror for rich-features group",
		);
	}
	assertNoCrossLocaleFakeTranslation({ enLlms, enRichMd });

	const md = await readText("dist/posts/rich-features.md");
	if (
		!md.includes("mermaid") &&
		!md.includes("graph") &&
		!md.includes("mc^2") &&
		!md.includes("E=mc")
	) {
		throw new Error("Markdown mirror missing mermaid/math content");
	}

	const bulkMd = await readText("dist/posts/export-post-22.md");
	if (!bulkMd.includes("Bulk 22") && !bulkMd.includes("Export bulk post 22")) {
		throw new Error(
			"Per-post .md mirror for export-post-22 missing expected body",
		);
	}

	const sitemap = await readText("dist/sitemap-0.xml");
	if (sitemapIndexesMarkdownMirrors(sitemap)) {
		throw new Error("sitemap indexes .md mirror URLs");
	}

	await assertPagefindExcludesMdMirrors();

	console.log("\nExport acceptance checks passed.");
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
