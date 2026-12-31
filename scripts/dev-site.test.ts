import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const REPO_ROOT = resolve(import.meta.dirname, "..");
const DEV_SITE = join(REPO_ROOT, "scripts/dev-site.mjs");

const FAKE_ASTRO = `import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const mode = process.env.FAKE_ASTRO_MODE ?? "stay";
const dir = join(process.cwd(), ".astro");
mkdirSync(dir, { recursive: true });
const portIndex = process.argv.indexOf("--port");
const port = portIndex !== -1 ? Number(process.argv[portIndex + 1]) : 0;
appendFileSync(
	join(dir, "starts.log"),
	JSON.stringify({ pid: process.pid, port }) + "\\n",
);
writeFileSync(join(dir, "dev.json"), JSON.stringify({ pid: process.pid, port }));
if (mode === "exit0" || mode === "exit1") {
	setTimeout(() => process.exit(mode === "exit0" ? 0 : 1), 400);
} else {
	setTimeout(() => process.exit(0), 20_000);
	process.on("SIGINT", () => process.exit(0));
	process.on("SIGTERM", () => process.exit(0));
	setInterval(() => {}, 1000);
}
`;

const dirs: string[] = [];
const children: ReturnType<typeof spawn>[] = [];

function delay(ms: number) {
	return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

async function waitUntil<T>(
	check: () => T | null | undefined | false,
	timeoutMs = 15_000,
): Promise<T> {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		const value = check();
		if (value) return value;
		await delay(50);
	}
	throw new Error("Timed out waiting for condition");
}

async function getFreePort(): Promise<number> {
	return await new Promise((resolvePort, reject) => {
		const server = net.createServer();
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			const port =
				address && typeof address === "object" ? address.port : 0;
			server.close(() => {
				if (!port) reject(new Error("Failed to allocate a free port"));
				else resolvePort(port);
			});
		});
	});
}

function createSite() {
	const site = realpathSync(mkdtempSync(join(tmpdir(), "ff-devsite-")));
	dirs.push(site);
	mkdirSync(join(site, "config"), { recursive: true });
	mkdirSync(join(site, "content/posts"), { recursive: true });
	mkdirSync(join(site, "content/spec"), { recursive: true });
	mkdirSync(join(site, "data"), { recursive: true });
	mkdirSync(join(site, "public"), { recursive: true });
	writeFileSync(join(site, "config/site.yaml"), "title: test\n");
	writeFileSync(join(site, "config/profile.yaml"), "name: test\n");
	writeFileSync(join(site, "content/spec/about.md"), "# About\n");
	writeFileSync(join(site, "content/posts/one.md"), "# One\n");
	return site;
}

function installFakeAstro(site: string) {
	const astroDir = join(site, ".shigure/node_modules/astro");
	mkdirSync(join(astroDir, "bin"), { recursive: true });
	writeFileSync(
		join(astroDir, "package.json"),
		JSON.stringify({ name: "astro", version: "0.0.0" }),
	);
	writeFileSync(join(astroDir, "bin/astro.mjs"), FAKE_ASTRO, "utf8");
}

function lockPathFor(site: string) {
	return join(site, ".shigure/.astro/dev.json");
}

function readJson(path: string) {
	try {
		return JSON.parse(readFileSync(path, "utf8"));
	} catch {
		return null;
	}
}

function startDevSite(site: string, port: number, mode = "stay") {
	const child = spawn(process.execPath, [DEV_SITE, site], {
		cwd: site,
		stdio: ["ignore", "pipe", "pipe"],
		shell: false,
		env: { ...process.env, PORT: String(port), FAKE_ASTRO_MODE: mode },
	});
	children.push(child);
	return child;
}

async function waitForExit(child: ReturnType<typeof spawn>, timeoutMs = 15_000) {
	if (child.exitCode !== null || child.signalCode !== null) {
		return { code: child.exitCode, signal: child.signalCode };
	}
	const result = await Promise.race([
		once(child, "exit"),
		delay(timeoutMs).then(() => {
			throw new Error("Timed out waiting for dev-site to exit");
		}),
	]);
	return { code: result[0], signal: result[1] };
}

async function spawnLiveProcess() {
	const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
		stdio: "ignore",
	});
	children.push(child);
	await once(child, "spawn");
	if (child.pid == null) throw new Error("missing pid");
	return child.pid;
}

afterEach(async () => {
	for (const child of children) {
		if (child.exitCode === null && child.signalCode === null) {
			child.kill("SIGTERM");
			await Promise.race([once(child, "exit"), delay(2000)]);
			if (child.exitCode === null && child.signalCode === null) {
				child.kill("SIGKILL");
				await Promise.race([once(child, "exit"), delay(1000)]);
			}
		}
	}
	children.length = 0;
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
	dirs.length = 0;
});

describe("dev-site lifecycle", () => {
	it("refuses a live lock before preparing the site", async () => {
		const site = createSite();
		const lockPath = lockPathFor(site);
		mkdirSync(join(site, ".shigure/.astro"), { recursive: true });
		const pid = await spawnLiveProcess();
		const raw = `${JSON.stringify({ pid, port: await getFreePort() })}\n`;
		writeFileSync(lockPath, raw);

		const result = spawnSync(process.execPath, [DEV_SITE, site], {
			cwd: site,
			encoding: "utf8",
			timeout: 15_000,
			env: { ...process.env, PORT: "", FAKE_ASTRO_MODE: "stay" },
		});

		expect(result.status).not.toBe(0);
		expect(`${result.stdout}${result.stderr}`).toMatch(/Refusing.*live pid/);
		expect(readFileSync(lockPath, "utf8")).toBe(raw);
		expect(existsSync(join(site, ".shigure/.standalone-sync.json"))).toBe(
			false,
		);
	});

	it("cleans dev.json when the direct child exits normally", async () => {
		const site = createSite();
		installFakeAstro(site);
		const port = await getFreePort();
		const child = startDevSite(site, port, "exit0");

		const { code } = await waitForExit(child);
		expect(code).toBe(0);
		expect(existsSync(lockPathFor(site))).toBe(false);
		expect(existsSync(join(site, ".shigure/.standalone-sync.json"))).toBe(
			true,
		);
	});

	it("recovers a dead lock and cleans up on SIGTERM", async () => {
		if (process.platform === "win32") return;
		const site = createSite();
		installFakeAstro(site);
		const port = await getFreePort();
		const dead = spawnSync(process.execPath, ["-e", "process.exit(0)"]);
		expect(dead.status).toBe(0);
		if (dead.pid == null) throw new Error("missing pid");
		mkdirSync(join(site, ".shigure/.astro"), { recursive: true });
		writeFileSync(
			lockPathFor(site),
			`${JSON.stringify({ pid: dead.pid, port })}\n`,
		);

		const child = startDevSite(site, port, "stay");
		const lock = await waitUntil(() => {
			const data = readJson(lockPathFor(site));
			return data && data.pid !== dead.pid ? data : null;
		});
		expect(lock.port).toBe(port);

		child.kill("SIGTERM");
		const { code } = await waitForExit(child);
		expect(code).toBe(0);
		expect(existsSync(lockPathFor(site))).toBe(false);
	});

	it("serializes rapid config changes and restarts on the same port", async () => {
		const site = createSite();
		installFakeAstro(site);
		const port = await getFreePort();
		const child = startDevSite(site, port, "stay");
		const startsPath = join(site, ".shigure/.astro/starts.log");
		await waitUntil(() => {
			const lock = readJson(lockPathFor(site));
			return lock && lock.port === port ? lock : null;
		});
		for (let i = 0; i < 5; i++) {
			writeFileSync(join(site, "config/site.yaml"), `title: test ${i}\n`);
			await delay(20);
		}
		await waitUntil(() => {
			if (!existsSync(startsPath)) return null;
			const lines = readFileSync(startsPath, "utf8")
				.trim()
				.split("\n")
				.filter(Boolean);
			return lines.length >= 2 ? lines : null;
		});
		await delay(500);
		const finalLines = readFileSync(startsPath, "utf8")
			.trim()
			.split("\n")
			.filter(Boolean)
			.map((line) => JSON.parse(line));
		expect(finalLines.length).toBeGreaterThanOrEqual(2);
		expect(finalLines.every((line) => line.port === port)).toBe(true);
		await waitUntil(() => {
			const lock = readJson(lockPathFor(site));
			return lock && lock.pid === finalLines.at(-1).pid ? lock : null;
		});

		child.kill("SIGTERM");
		const { code } = await waitForExit(child);
		expect(code).toBe(0);
		expect(existsSync(lockPathFor(site))).toBe(false);
	});
});
