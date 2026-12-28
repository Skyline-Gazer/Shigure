/* This is a script to create a new post markdown file with front-matter */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { pinyin } from "pinyin-pro";

const POSTS_ROOT = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../content/posts",
);

function getDate() {
	const today = new Date();
	const year = today.getFullYear();
	const month = String(today.getMonth() + 1).padStart(2, "0");
	const day = String(today.getDate()).padStart(2, "0");

	return `${year}-${month}-${day}`;
}

const args = process.argv.slice(2);

if (args.length === 0) {
	console.error(`Error: No filename argument provided
Usage: npm run new-post -- <filename>`);
	process.exit(1);
}

let fileName = args[0].replaceAll("\\", "/");

if (fileName.includes("\0") || fileName.includes("..")) {
	console.error("Error: Invalid filename (path traversal is not allowed)");
	process.exit(1);
}

const fileExtensionRegex = /\.(md|mdx)$/i;
if (!fileExtensionRegex.test(fileName)) {
	fileName += ".md";
}

const fullPath = path.resolve(POSTS_ROOT, fileName);
if (
	!fullPath.startsWith(`${POSTS_ROOT}${path.sep}`) &&
	fullPath !== POSTS_ROOT
) {
	console.error("Error: Path must stay inside content/posts/");
	process.exit(1);
}

let slug = fileName.replace(fileExtensionRegex, "");
if (slug.endsWith("/index")) {
	slug = slug.slice(0, -"/index".length);
}

slug = slug
	.split("/")
	.map((segment) => {
		if (!/[一-鿿]/.test(segment)) return segment;
		const chars = [...segment];
		const parts = [];
		let buf = "";
		for (const ch of chars) {
			if (/[一-鿿]/.test(ch)) {
				if (buf) {
					parts.push(buf);
					buf = "";
				}
				parts.push(pinyin(ch, { toneType: "none", type: "array" })[0]);
			} else {
				buf += ch;
			}
		}
		if (buf) parts.push(buf);
		return parts
			.join("-")
			.toLowerCase()
			.replace(/[^a-z0-9-]/g, "")
			.replace(/-+/g, "-")
			.replace(/^-|-$/g, "");
	})
	.join("/");

if (fs.existsSync(fullPath)) {
	console.error(
		`Error: File ${path.relative(process.cwd(), fullPath)} already exists`,
	);
	process.exit(1);
}

const dirPath = path.dirname(fullPath);
if (!fs.existsSync(dirPath)) {
	fs.mkdirSync(dirPath, { recursive: true });
}

const frontmatter = {
	title: args[0],
	published: getDate(),
	description: "",
	image: "",
	tags: [],
	category: "",
	draft: false,
	lang: "",
	slug,
};

const content = matter.stringify("\n", frontmatter);

fs.writeFileSync(fullPath, content, "utf8");

console.log(`Post ${path.relative(process.cwd(), fullPath)} created`);
