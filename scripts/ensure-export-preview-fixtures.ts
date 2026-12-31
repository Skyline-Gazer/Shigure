/**
 * Materialize isolated LLM/Markdown acceptance fixtures under tests/fixtures/export-preview/.
 * Not loaded in production builds (see content.config.ts).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = path.join(ROOT, "tests/fixtures/export-preview");

function write(rel: string, fm: Record<string, unknown>, body: string) {
	const full = path.join(BASE, rel);
	fs.mkdirSync(path.dirname(full), { recursive: true });
	fs.writeFileSync(full, matter.stringify(body, fm), "utf8");
}

function main() {
	const marker = path.join(BASE, ".fixtures-version");
	const version = "4";
	if (
		fs.existsSync(marker) &&
		fs.readFileSync(marker, "utf8").trim() === version
	) {
		console.log("Export preview fixtures up to date");
		return;
	}

	if (fs.existsSync(BASE)) {
		fs.rmSync(BASE, { recursive: true, force: true });
	}
	fs.mkdirSync(BASE, { recursive: true });

	for (let i = 1; i <= 22; i++) {
		const d = new Date("2024-01-01");
		d.setUTCDate(d.getUTCDate() + i);
		write(
			`bulk/export-post-${String(i).padStart(2, "0")}.md`,
			{
				title: `Export bulk post ${i}`,
				published: d,
				description: `Fixture ${i} for llms export cap test`,
				draft: false,
				tags: ["export-fixture"],
				category: "",
			},
			`# Bulk ${i}\n\n\`\`\`js\nconsole.log(${i});\n\`\`\`\n`,
		);
	}

	write(
		"rich-features/index.md",
		{
			title: "Export rich features",
			published: new Date("2024-06-01"),
			updated: new Date("2024-06-15"),
			description: "Mermaid, math, attachment",
			draft: false,
			translationKey: "export-rich",
			attachments: [{ name: "notes.txt", path: "./notes.txt" }],
		},
		`# Rich\n\n\`\`\`mermaid\ngraph LR; A-->B;\n\`\`\`\n\n$$\nE=mc^2\n$$\n\n::github{repo="CuteLeaf/Firefly"}\n`,
	);
	fs.writeFileSync(
		path.join(BASE, "rich-features/notes.txt"),
		"export fixture attachment\n",
		"utf8",
	);

	write(
		"rich-features/index.en.md",
		{
			title: "Export rich features (EN)",
			published: new Date("2024-06-01"),
			lang: "en",
			translationKey: "export-rich",
			draft: false,
		},
		`# Rich EN only body\n`,
	);

	write(
		"missing-translation/index.md",
		{
			title: "ZH only export group",
			published: new Date("2024-07-01"),
			translationKey: "export-missing-en",
			draft: false,
		},
		`Default lang only — no en file.\n`,
	);

	fs.writeFileSync(marker, version, "utf8");
	console.log("Wrote export preview fixtures");
}

main();
