import { join } from "node:path";

import { resolveSiteRoot, runThemeScript } from "./lib.mjs";

const siteRoot = resolveSiteRoot(process.argv[2]);
runThemeScript(siteRoot, "clean-site.mjs");