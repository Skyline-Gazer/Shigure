import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pagesPath = path.join(root, "exampleSite/.pages.yml");
const backupPath = path.join(root, "exampleSite/.pages.yml.__verify_backup");

function run(cmd: string) {
	execSync(cmd, { cwd: root, stdio: "inherit" });
}

if (!fs.existsSync(pagesPath)) {
	console.log("No exampleSite/.pages.yml present — running standard checks only.");
	run("npx tsx scripts/validate-content.ts");
	run("node scripts/site/check.mjs");
	process.exit(0);
}

fs.renameSync(pagesPath, backupPath);
console.log("Renamed exampleSite/.pages.yml → exampleSite/.pages.yml.__verify_backup");

try {
	run("npx tsx scripts/validate-content.ts");
	run("pnpm type-check");
	run("node scripts/site/check.mjs");
	console.log(
		"OK: Shigure does not require .pages.yml for validation or type-check",
	);
} finally {
	fs.renameSync(backupPath, pagesPath);
	console.log("Restored exampleSite/.pages.yml");
}