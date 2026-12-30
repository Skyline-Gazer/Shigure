import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pagesPath = path.join(root, ".pages.yml");
const backupPath = path.join(root, ".pages.yml.__verify_backup");

function run(cmd: string) {
	execSync(cmd, { cwd: root, stdio: "inherit" });
}

if (!fs.existsSync(pagesPath)) {
	console.log("No .pages.yml present — running standard checks only.");
	run("npx tsx scripts/validate-content.ts");
	run("pnpm exec astro check");
	process.exit(0);
}

fs.renameSync(pagesPath, backupPath);
console.log("Renamed .pages.yml → .pages.yml.__verify_backup");

try {
	run("npx tsx scripts/validate-content.ts");
	run("pnpm type-check");
	run("pnpm exec astro check");
	console.log(
		"OK: Shigure does not require .pages.yml for validation or type-check",
	);
} finally {
	fs.renameSync(backupPath, pagesPath);
	console.log("Restored .pages.yml");
}
