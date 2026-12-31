import { execSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const themeRoot = process.cwd();
const exampleSite = path.join(themeRoot, "exampleSite");
const preparedDist = path.join(exampleSite, ".shigure", "dist");
const jointFixture = path.join(
	themeRoot,
	"tests/fixtures/content/posts/_joint-preview",
);
const jointDest = path.join(exampleSite, "content/posts/_joint-preview");

const env = {
	...process.env,
	JOINT_LOADER_INCLUDE_JOINT_PREVIEW: "1",
	JOINT_PREVIEW: "1",
	SHIGURE_SITE_ROOT: exampleSite,
	SITE_URL: process.env.SITE_URL ?? "https://example.com",
};

function run(cmd: string) {
	execSync(cmd, { cwd: themeRoot, env, stdio: "inherit" });
}

async function assertExists(abs: string) {
	try {
		await fs.access(abs);
	} catch {
		throw new Error(`Missing expected output: ${abs}`);
	}
}

async function readText(abs: string): Promise<string> {
	return fs.readFile(abs, "utf8");
}

async function findHtmlWithMarker(
	dir: string,
	marker: string,
): Promise<string | null> {
	let entries: string[] = [];
	try {
		entries = await fs.readdir(dir, { recursive: true, encoding: "utf8" });
	} catch {
		return null;
	}
	for (const rel of entries) {
		if (!rel.endsWith("index.html")) continue;
		const full = path.join(dir, rel);
		const text = await fs.readFile(full, "utf8");
		if (text.includes(marker)) return full;
	}
	return null;
}

async function main() {
	console.log("=== Joint acceptance preview build (#92) ===\n");

	await fs.rm(jointDest, { recursive: true, force: true });
	await fs.cp(jointFixture, jointDest, { recursive: true });

	run("npx tsx scripts/validate-content.ts");
	run("node scripts/site/build.mjs");

	const jaJoint = await findHtmlWithMarker(
		path.join(preparedDist, "ja/categories"),
		"Joint C (ja)",
	);
	if (!jaJoint) {
		throw new Error("ja category page with Joint C (ja) not found in dist/");
	}
	console.log(`Found ja joint category page: ${path.relative(themeRoot, jaJoint)}`);

	const jointHtml = await fs.readFile(jaJoint, "utf8");
	if (
		!jointHtml.includes('rel="canonical"') ||
		!jointHtml.includes("hreflang")
	) {
		throw new Error("ja joint category page missing canonical or hreflang");
	}

	const jaPage2Path = jaJoint.includes("/2/index.html")
		? jaJoint
		: jaJoint.replace(/\/index\.html$/, "/2/index.html");
	if (jaPage2Path.includes("/2/index.html")) {
		const page2 = await fs.readFile(jaPage2Path, "utf8");
		if (!page2.includes('rel="canonical"') || !page2.includes("hreflang")) {
			throw new Error("ja category page 2 missing canonical or hreflang");
		}
		console.log(
			`Validated paginated page: ${path.relative(themeRoot, jaPage2Path)}`,
		);
	} else {
		throw new Error(
			"Expected ja category page 2 for joint fixtures (3 posts, page size 2)",
		);
	}

	await assertExists(path.join(preparedDist, "categories/network/index.html"));

	const sitemap = await readText(path.join(preparedDist, "sitemap-0.xml"));
	if (!sitemap.includes("/categories/")) {
		throw new Error("sitemap missing category term URLs");
	}

	console.log("\n=== Joint preview checks passed (build artifacts) ===");
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});