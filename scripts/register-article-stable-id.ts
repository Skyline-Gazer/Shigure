/**
 * Assign a persistent UUID for a translation group (manual / Pages CMS path).
 * Usage: pnpm exec tsx scripts/register-article-stable-id.ts <groupKey> [uuid]
 */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STABLE_PATH = path.join(ROOT, "data/article-stable-ids.yaml");

function main() {
	const groupKey = process.argv[2];
	const explicit = process.argv[3];
	if (!groupKey) {
		console.error(
			"Usage: tsx scripts/register-article-stable-id.ts <groupKey> [uuid]",
		);
		process.exit(1);
	}
	let groups: Record<string, string> = {};
	try {
		const parsed = parse(fs.readFileSync(STABLE_PATH, "utf8")) as {
			groups?: Record<string, string>;
		};
		groups = parsed.groups ?? {};
	} catch {
		groups = {};
	}
	if (groups[groupKey] && !explicit) {
		console.log(groups[groupKey]);
		return;
	}
	groups[groupKey] = explicit ?? randomUUID();
	const sorted = Object.fromEntries(
		Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)),
	);
	fs.mkdirSync(path.dirname(STABLE_PATH), { recursive: true });
	fs.writeFileSync(STABLE_PATH, stringify({ groups: sorted }), "utf8");
	console.log(`Registered ${groupKey} → ${groups[groupKey]}`);
}

main();
