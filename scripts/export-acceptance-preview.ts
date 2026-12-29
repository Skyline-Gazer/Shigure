import { execSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();

const env = {
	...process.env,
	EXPORT_LOADER_INCLUDE_EXPORT_PREVIEW: "1",
	EXPORT_POSTS_ONLY_PREVIEW: "1",
	JOINT_LOADER_INCLUDE_JOINT_PREVIEW: "0",
};

function run(cmd: string) {
	execSync(cmd, { cwd: root, env, stdio: "inherit" });
}

async function readText(rel: string) {
	return fs.readFile(path.join(root, rel), "utf8");
}

async function main() {
	console.log("=== Export / LLM / Markdown acceptance (#94 WP01–02) ===\n");
	run("npx tsx scripts/ensure-export-preview-fixtures.ts");
	run("npx tsx scripts/validate-content.ts");
	run("npx astro build --force");
	run("npx tsx scripts/run-pagefind.ts");

	const llms = await readText("dist/llms.txt");
	const bulkMatches = llms.match(/export-post/g) ?? [];
	if (bulkMatches.length < 22) {
		throw new Error(
			`llms.txt lists ${bulkMatches.length} export-post refs, expected >= 22`,
		);
	}

	const llmsFull = await readText("dist/llms-full.txt");
	if (!llmsFull.includes("Export bulk post 22")) {
		throw new Error("llms-full.txt missing bulk post 22");
	}

	const md = await readText("dist/posts/rich-features.md");
	if (
		!md.includes("mermaid") &&
		!md.includes("graph") &&
		!md.includes("mc^2") &&
		!md.includes("E=mc")
	) {
		throw new Error("Markdown mirror missing mermaid/math content");
	}

	const sitemap = await readText("dist/sitemap-0.xml");
	if (sitemap.includes(".md</loc>") || sitemap.includes(".md<")) {
		throw new Error("sitemap indexes .md mirror URLs");
	}

	const pagefindMeta = await fs.readFile(
		path.join(root, "dist/pagefind/pagefind-entry.json"),
		"utf8",
	).catch(() => "{}");
	if (pagefindMeta.includes("export-post-01.md")) {
		throw new Error("pagefind indexed markdown mirror path");
	}

	console.log("\nExport acceptance checks passed.");
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});