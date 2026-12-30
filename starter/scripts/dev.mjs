import { spawn } from "node:child_process";
import { join } from "node:path";

import { getSiteRoot, themeScriptsDir } from "./lib.mjs";

const siteRoot = getSiteRoot();
const scriptPath = join(themeScriptsDir(siteRoot), "dev-site.mjs");

const child = spawn(process.execPath, [scriptPath, siteRoot], {
	cwd: siteRoot,
	stdio: "inherit",
	shell: false,
});

child.on("exit", (code, signal) => {
	if (signal) {
		process.kill(process.pid, signal);
		return;
	}
	process.exit(code ?? 1);
});

child.on("error", (error) => {
	console.error(error.message);
	process.exit(1);
});