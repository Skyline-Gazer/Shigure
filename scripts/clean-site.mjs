import { cleanPreparedSite, resolveSitePaths } from "./standalone-site.mjs";

const [root] = process.argv.slice(2);
if (!root || process.argv.length !== 3) {
	throw new Error("Usage: node scripts/clean-site.mjs <site-directory>");
}
resolveSitePaths(root);
cleanPreparedSite(root);
console.log("Removed prepared site in " + root + "/.shigure");
