import { readFileSync } from "node:fs";
import { join } from "node:path";

import { getSiteRoot } from "./lib.mjs";

const REPO = "Skyline-Gazer/Shigure";
const BRANCH_NAMES = new Set(["dev", "master", "main", "HEAD"]);

export function readPinCommit(siteRoot = getSiteRoot()) {
	const pinPath = join(siteRoot, "shigure-theme.pin");
	const text = readFileSync(pinPath, "utf8");
	const match = /^commit=(.+)$/m.exec(text);
	if (!match?.[1]?.trim()) {
		throw new Error(`Missing commit= line in ${pinPath}`);
	}
	return match[1].trim();
}

export function isCommitSha(value) {
	return /^[0-9a-f]{7,40}$/i.test(value);
}

export function isTagName(value) {
	return /^v[0-9].*/.test(value) && !value.includes("..");
}

export function rejectBranchTarget(value) {
	const lower = value.toLowerCase();
	if (BRANCH_NAMES.has(lower)) {
		throw new Error(`Refusing branch target "${value}". Use a Release tag or commit SHA.`);
	}
	if (/^(feat|fix|chore|release)\//.test(lower)) {
		throw new Error(`Refusing branch-like target "${value}". Use a Release tag or commit SHA.`);
	}
}

export function parseExplicitTarget(argv) {
	const args = argv.filter(a => a !== "--");
	if (args.length === 0) return null;
	if (args.length > 1) {
		throw new Error("Pass at most one tag or commit SHA, e.g. pnpm upgrade-theme -- v1.0.0");
	}
	const target = args[0].trim();
	rejectBranchTarget(target);
	if (!isCommitSha(target) && !isTagName(target)) {
		throw new Error(
			`Unrecognized version "${target}". Use a Release tag (v1.2.3) or commit SHA.`,
		);
	}
	return target;
}

export async function fetchLatestStableReleaseTag() {
	const response = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, {
		headers: { Accept: "application/vnd.github+json", "User-Agent": "shigure-starter" },
	});
	if (!response.ok) {
		throw new Error(`GitHub releases API failed: ${response.status}`);
	}
	const releases = await response.json();
	for (const release of releases) {
		if (release.draft || release.prerelease) continue;
		if (release.tag_name) return release.tag_name;
	}
	return null;
}