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

let childExited = false;
let spawnFailed = false;

function forwardSignal(signal) {
	if (childExited || spawnFailed) return;
	if (child.exitCode !== null || child.signalCode !== null) return;
	try {
		child.kill(signal);
	} catch {
		// already gone
	}
}

const onSigint = () => forwardSignal("SIGINT");
const onSigterm = () => forwardSignal("SIGTERM");

function removeSignalHandlers() {
	process.off("SIGINT", onSigint);
	process.off("SIGTERM", onSigterm);
}

process.on("SIGINT", onSigint);
process.on("SIGTERM", onSigterm);

child.on("exit", (code, signal) => {
	if (childExited) return;
	childExited = true;
	removeSignalHandlers();
	if (signal) {
		if (process.platform !== "win32") {
			try {
				process.kill(process.pid, signal);
				return;
			} catch {
				// fall through to numeric exit code
			}
		}
		const codeForSignal =
			signal === "SIGINT" ? 130 : signal === "SIGTERM" ? 143 : 1;
		process.exit(codeForSignal);
	}
	process.exit(code ?? 1);
});

child.on("error", (error) => {
	if (spawnFailed) return;
	spawnFailed = true;
	removeSignalHandlers();
	console.error(error.message);
	process.exit(1);
});
