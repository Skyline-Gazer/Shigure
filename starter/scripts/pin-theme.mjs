import { join } from "node:path";

import { getSiteRoot, runGit } from "./lib.mjs";
import { isCommitSha, readPinCommit, rejectBranchTarget } from "./theme-version.mjs";

const siteRoot = getSiteRoot();
const themeDir = join(siteRoot, "themes", "shigure");
const explicit = process.argv[2]?.trim();

let target = explicit;
if (!target) {
	target = readPinCommit(siteRoot);
} else {
	rejectBranchTarget(target);
	if (!isCommitSha(target)) {
		console.error("pin-theme expects a commit SHA, or omit to use shigure-theme.pin");
		process.exit(1);
	}
}

runGit(themeDir, ["checkout", target]);
console.log(`Theme submodule at ${target}`);