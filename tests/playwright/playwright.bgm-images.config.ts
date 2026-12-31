import { defineConfig, devices } from "@playwright/test";

const cfBase =
	process.env.CF_INTEGRATION_PREVIEW_BASE_URL ??
	"https://shigure-integration-preview.r7a.workers.dev";
const vercelBase = process.env.VERCEL_PREVIEW_BASE_URL;

const projects = [
	{
		name: "cf-desktop",
		use: {
			...devices["Desktop Chrome"],
			baseURL: cfBase,
		},
	},
	{
		name: "cf-mobile",
		use: {
			...devices["Pixel 5"],
			baseURL: cfBase,
		},
	},
];

if (vercelBase) {
	projects.push(
		{
			name: "vercel-desktop",
			use: { ...devices["Desktop Chrome"], baseURL: vercelBase },
		},
		{
			name: "vercel-mobile",
			use: { ...devices["Pixel 5"], baseURL: vercelBase },
		},
	);
}

export default defineConfig({
	testDir: "../../src/components/features",
	testMatch: ["AgwP1BgmImageAcceptance.spec.ts"],
	timeout: 240000,
	retries: 0,
	expect: { timeout: 30000 },
	workers: 1,
	use: {
		trace: "retain-on-failure",
	},
	projects,
});