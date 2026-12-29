/**
 * WP06: Compare cold build, no-change rebuild, and single-post touch rebuild.
 * Does not change build flags; records timings only.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(label: string, env: NodeJS.ProcessEnv = {}) {
	const started = Date.now();
	const r = spawnSync("pnpm", ["exec", "astro", "build", "--force"], {
		cwd: ROOT,
		env: { ...process.env, ...env },
		stdio: "inherit",
	});
	const ms = Date.now() - started;
	console.log(`[${label}] ${ms}ms exit=${r.status}`);
	return { label, ms, exit: r.status ?? 1 };
}

async function main() {
	const out: Array<{ label: string; ms: number; exit: number }> = [];
	out.push(run("cold-force"));
	out.push(run("no-change-force"));
	const touchTarget = path.join(ROOT, "content/posts/markdown-extended.md");
	if (fs.existsSync(touchTarget)) {
		const t = fs.readFileSync(touchTarget);
		fs.utimesSync(touchTarget, new Date(), new Date());
		out.push(run("touch-one-post-force"));
		fs.writeFileSync(touchTarget, t);
	}
	const report = {
		measuredAt: new Date().toISOString(),
		node: process.version,
		results: out,
		note: "Uses astro build --force per repo pipeline; incremental cache gains require separate experiment without --force.",
	};
	const docPath = path.join(
		ROOT,
		"docs/wp06-build-cache-assessment-2026-12-29.md",
	);
	const body = `---
title: WP06 build cache assessment
date: 2026-12-29
---

## Measurements (local)

| Scenario | Duration (ms) | Exit |
|----------|---------------|------|
${out.map((r) => `| ${r.label} | ${r.ms} | ${r.exit} |`).join("\n")}

## Conclusion (draft)

- Production \`pnpm build\` still uses \`astro build --force\` for deterministic output; timings above characterize full rebuild cost.
- No low-cost incremental cache change was applied in this pass without dist parity proof against a non-force build.
- Revisit only if a staged experiment shows consistent wall-clock reduction without artifact drift.

\`\`\`json
${JSON.stringify(report, null, 2)}
\`\`\`
`;
	fs.writeFileSync(docPath, body, "utf8");
	console.log(`Wrote ${docPath}`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});