import { syncPreparedSite } from "./standalone-site.mjs";

const [root] = process.argv.slice(2);
if (!root || process.argv.length !== 3) {
	throw new Error("Usage: node scripts/prepare-site.mjs <site-directory>");
}
const { output } = syncPreparedSite(root);
console.log("Prepared site in " + output);
