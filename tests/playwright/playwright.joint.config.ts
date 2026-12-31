import { defineConfig, devices } from "@playwright/test";

const port = 4337;
const baseURL = `http://127.0.0.1:${port}`;

/** Joint preview dist (#92) — build includes _joint-preview fixtures only. */
export default defineConfig({
	testDir: "../../src/components/features",
	testMatch: ["**/JointTaxonomySwup.spec.ts"],
	timeout: 120000,
	expect: { timeout: 15000 },
	workers: 1,
	retries: 0,
	projects: [
		{ name: "joint-chromium", use: { ...devices["Desktop Chrome"] } },
		{ name: "joint-webkit", use: { ...devices["Desktop Safari"] } },
	],
	use: { baseURL, trace: "retain-on-failure" },
	webServer: {
		command:
			process.env.JOINT_SKIP_BUILD === "1"
				? `pnpm preview --host 127.0.0.1 --port ${port}`
				: `pnpm build:joint-preview && pnpm preview --host 127.0.0.1 --port ${port}`,
		url: baseURL,
		reuseExistingServer: !process.env.CI,
		timeout: 600000,
		env: { ASTRO_PREVIEW_BACKGROUND: "1" },
	},
});