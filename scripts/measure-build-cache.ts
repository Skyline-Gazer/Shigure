/**
 * WP06: Compare astro build with and without --force.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPORT = path.join(ROOT, "scripts/reports/wp06-build-cache-measurements.json");
const POST_PROBE = path.join(
	ROOT,
	"exampleSite/content/posts/markdown-extended.md",
);

function hashTree(dir: string): string {
	const h = crypto.createHash("sha256");
	const walk = (rel: string) => {
		const abs = path.join(dir, rel);
		const st = fs.statSync(abs);
		if (st.isDirectory()) {
			for (const name of fs.readdirSync(abs).sort()) {
				if (name === "pagefind" || name === ".astro") continue;
				walk(path.join(rel, name));
			}
			return;
		}
		h.update(rel);
		h.update(fs.readFileSync(abs));
	};
	if (fs.existsSync(dir)) walk("");
	return h.digest("hex").slice(0, 16);
}

function astroBuild(label: string, force: boolean, touchPost?: boolean) {
	if (touchPost) {
		const p = POST_PROBE;
		const text = fs.readFileSync(p, "utf8");
		fs.writeFileSync(p, `${text}\n<!-- cache-probe -->\n`, "utf8");
	}
	const started = Date.now();
	const args = ["exec", "astro", "build", ...(force ? ["--force"] : [])];
	const r = spawnSync("pnpm", args, {
		cwd: ROOT,
		env: process.env,
		stdio: "inherit",
	});
	const ms = Date.now() - started;
	const digest = hashTree(path.join(ROOT, "dist"));
	if (touchPost) {
		const p = POST_PROBE;
		fs.writeFileSync(
			p,
			fs.readFileSync(p, "utf8").replace(/\n<!-- cache-probe -->\n$/, "\n"),
			"utf8",
		);
	}
	return { label, force, ms, exit: r.status ?? 1, distDigest: digest };
}

function main() {
	const results = [
		astroBuild("cold-with-force", true, false),
		astroBuild("repeat-with-force", true, false),
		astroBuild("touch-post-with-force", true, true),
		astroBuild("cold-no-force", false, false),
		astroBuild("repeat-no-force", false, false),
		astroBuild("touch-post-no-force", false, true),
	];
	const payload = {
		measuredAt: new Date().toISOString(),
		node: process.version,
		results,
		distParity: {
			forceRepeat: results[0].distDigest === results[1].distDigest,
			noForceRepeat: results[3].distDigest === results[4].distDigest,
			forceVsNoForceCold: results[0].distDigest === results[3].distDigest,
		},
	};
	fs.writeFileSync(REPORT, JSON.stringify(payload, null, 2), "utf8");
	console.log(`Wrote ${REPORT}`);
}

main();
