import { spawn } from "node:child_process";
import { join } from "node:path";

import { resolveSiteRoot, themeScriptsDir } from "./lib.mjs";

const siteRoot = resolveSiteRoot(process.argv[2]);
const scriptPath = join(themeScriptsDir(siteRoot), "dev-site.mjs");

const child = spawn(process.execPath, [scriptPath, siteRoot], {
	cwd: siteRoot,
	stdio: "inherit",
	shell: false,
});

function forwardSignal(signal) {
	if (child.exitCode !== null || child.signalCode !== null) return;
	try {
		child.kill(signal);
	} catch {
		// already gone
	}
}

process.on("SIGINT", () => forwardSignal("SIGINT"));
process.on("SIGTERM", () => forwardSignal("SIGTERM"));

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
