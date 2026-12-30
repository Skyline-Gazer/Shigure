/**
 * Audit snapshot CDN medium hashes against meta/bgm/image_sources.json coverage
 * and probe production /agw/cdn/bgm/{id} (expect not 404/5xx for allowlisted sources).
 *
 * Usage: node scripts/verify-bgm-cdn-coverage.mjs /tmp/snap.json /tmp/imgmap.json
 */
import { readFileSync } from "node:fs";

const SNAP = process.argv[2];
const MAP = process.argv[3];
const BASE = "https://firefly.r7a.workers.dev";

if (!SNAP || !MAP) {
	console.error(
		"Usage: node scripts/verify-bgm-cdn-coverage.mjs <snap.json> <image_sources.json>",
	);
	process.exit(1);
}

const snapshot = JSON.parse(readFileSync(SNAP, "utf8"));
const map = JSON.parse(readFileSync(MAP, "utf8"));

import { createHash } from "node:crypto";

function hashFromImageRef(ref) {
	const s = String(ref);
	const cdn = s.match(/\/agw\/cdn\/bgm\/([0-9a-f]{64})/);
	if (cdn?.[1]) return cdn[1];
	if (s.startsWith("https://")) {
		return createHash("sha256").update(s).digest("hex");
	}
	return null;
}

const mediums = [];
for (const row of snapshot) {
	const medium = row?.subject?.images?.medium;
	if (medium) mediums.push(medium);
}

let missingMap = 0;
const hashes = [];
for (const url of mediums) {
	const h = hashFromImageRef(url);
	if (!h) continue;
	hashes.push(h);
	if (!map[h]) missingMap += 1;
}

console.log(
	`snapshot_items=${snapshot.length} medium_cdn=${hashes.length} missing_in_map=${missingMap}`,
);

async function probe(id) {
	const resp = await fetch(`${BASE}/agw/cdn/bgm/${id}`, { redirect: "manual" });
	return resp.status;
}

const sample = hashes.slice(0, 24);
const stats = { ok: 0, bad: 0 };
for (const h of sample) {
	const st = await probe(h);
	const good = st >= 200 && st < 400;
	if (good) stats.ok += 1;
	else stats.bad += 1;
	if (!good) console.log("BAD", h, st);
}
console.log(`probe_sample=${sample.length} ok=${stats.ok} bad=${stats.bad}`);
