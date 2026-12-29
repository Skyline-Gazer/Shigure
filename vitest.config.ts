import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: {
			"@modules": path.resolve(import.meta.dirname, "./modules"),
			"@anime/server": path.resolve(import.meta.dirname, "./modules/anime/server"),
			"@ghc/server": path.resolve(import.meta.dirname, "./modules/github-card/server"),
			"@anime/types": path.resolve(import.meta.dirname, "./modules/anime/types"),
			"@": path.resolve(import.meta.dirname, "./src"),
			"@components": path.resolve(import.meta.dirname, "./src/components"),
			"@assets": path.resolve(import.meta.dirname, "./src/assets"),
			"@constants": path.resolve(import.meta.dirname, "./src/constants"),
			"@utils": path.resolve(import.meta.dirname, "./src/utils"),
			"@i18n": path.resolve(import.meta.dirname, "./src/i18n"),
			"@layouts": path.resolve(import.meta.dirname, "./src/layouts"),
		},
	},
	test: {
		environment: "node",
		include: [
			"modules/anime/server/**/*.test.ts",
			"modules/anime/bangumi/client/**/*.test.ts",
			"modules/github-card/server/**/*.test.ts",
			"src/i18n/**/*.test.ts",
			"src/utils/**/*.test.ts",
			"src/content-validation/**/*.test.ts",
			"scripts/**/*.test.ts",
		],
	},
});