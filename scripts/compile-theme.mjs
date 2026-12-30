// Standalone builds only. Generate small, typed config modules in the disposable
// project. The theme checkout and site inputs are never modified.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { parse } from "yaml";

import { modules } from "./theme-sections.mjs";

const file = "config/theme.yaml";
if (!existsSync(".standalone-site")) throw new Error("Run in a prepared site");
const config = existsSync(file)
	? parse(readFileSync(file, "utf8"), { maxAliasCount: 0 })
	: {};
function object(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}
if (!object(config)) throw new Error(file + ": expected a mapping");
for (const key of Object.keys(config)) {
	if (key === "fontsList" && Array.isArray(config[key])) continue;
	if (!Object.hasOwn(modules, key) || !object(config[key])) {
		throw new Error(file + ": invalid section " + key);
	}
}
for (const key of [
	"title",
	"subtitle",
	"description",
	"keywords",
	"timezone",
	"siteStartDate",
	"pages",
	"lang",
	"site_url",
]) {
	if (Object.hasOwn(config.site ?? {}, key))
		throw new Error(file + ": use site.yaml or SITE_URL for " + key);
}
if (Object.hasOwn(config.site?.navbar ?? {}, "title"))
	throw new Error("Use site.yaml for navbar.title");
const size = config.site?.pagination?.postsPerPage;
if (size !== undefined && (!Number.isSafeInteger(size) || size < 1)) {
	throw new Error(file + ": postsPerPage must be a positive integer");
}

const provider = config.comments?.type;
const required = {
	twikoo: ["envId"],
	waline: ["serverURL"],
	artalk: ["server"],
	giscus: ["repo", "repoId", "category", "categoryId"],
	disqus: ["shortname"],
};
if (Object.hasOwn(required, provider)) {
	for (const key of required[provider]) {
		if (!config.comments[provider]?.[key]?.trim?.()) {
			throw new Error(file + ": missing comments." + provider + "." + key);
		}
	}
}

function literal(value) {
	return JSON.stringify(
		value,
		(key, item) => {
			if (
				["__proto__", "prototype", "constructor"].includes(key) ||
				item === null ||
				(typeof item === "number" && !Number.isFinite(item))
			) {
				throw new Error(file + ": invalid key or value at " + key);
			}
			return item;
		},
		2,
	);
}

const outputs = new Map();
for (const [section, name] of Object.entries(modules)) {
	const path = resolve("src/config", name + ".ts");
	const base = "./" + name + ".defaults";
	const original = path.replace(/\.ts$/, ".defaults.ts");
	if (!existsSync(original)) {
		if (Object.hasOwn(config, section))
			throw new Error("Missing defaults for " + section);
		continue;
	}
	const lines = ['export * from "' + base + '";'];
	if (Object.hasOwn(config, section)) {
		lines.push(
			"import { " + name + ' as defaults } from "' + base + '";',
			'import { mergeTheme } from "../utils/merge-theme";',
		);
		let expression = "mergeTheme(defaults, " + literal(config[section]) + ")";
		if (section === "display") {
			lines.push(
				'import { resolveDisplaySettingsConfig } from "../utils/display-settings-utils";',
			);
			expression = "resolveDisplaySettingsConfig(" + expression + ")";
		}
		lines.push(
			"export const " + name + ": typeof defaults = " + expression + ";",
		);
	}
	if (section === "fonts" && config.fontsList) {
		lines.push(
			'import type { fontsList as originalFonts } from "' + base + '";',
			"export const fontsList: typeof originalFonts = " +
				literal(config.fontsList) +
				";",
		);
	}
	outputs.set(path, lines.join("\n") + "\n");
}

// Check only generated inputs against the theme's own TypeScript contracts.
const options = {
	noEmit: true,
	strict: true,
	skipLibCheck: true,
	types: [],
	target: ts.ScriptTarget.ESNext,
	module: ts.ModuleKind.ESNext,
	moduleResolution: ts.ModuleResolutionKind.Bundler,
	paths: { "@/*": [resolve("src/*")] },
};
const host = ts.createCompilerHost(options);
const read = host.readFile.bind(host);
host.readFile = (path) => outputs.get(resolve(path)) ?? read(path);
const program = ts.createProgram([...outputs.keys()], options, host);
for (const path of outputs.keys()) {
	const source = program.getSourceFile(path);
	const errors = [
		...program.getSyntacticDiagnostics(source),
		...program.getSemanticDiagnostics(source),
	];
	if (errors.length)
		throw new Error(
			file +
				" (" +
				path +
				"): " +
				errors
					.map((e) => ts.flattenDiagnosticMessageText(e.messageText, "\n"))
					.join("\n"),
		);
}
for (const [path, source] of outputs) writeFileSync(path, source);
