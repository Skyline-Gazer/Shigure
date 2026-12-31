export interface SyncPreparedSiteOptions {
	overlayPaths?: string[];
}

export interface SyncPreparedSiteResult {
	site: string;
	theme: string;
	output: string;
	hasThemeYaml: boolean;
}

export function resolveSitePaths(siteArg: string): {
	site: string;
	theme: string;
	output: string;
};
export function validateSiteInputs(site: string): void;
export function getThemeFileList(theme: string): string[];
export function getThemeRevision(theme: string): string;
export function collectOverlayFiles(site: string): string[];
export function syncPreparedSite(
	siteArg: string,
	options?: SyncPreparedSiteOptions,
): SyncPreparedSiteResult;
export function cleanPreparedSite(siteArg: string): void;
export function relSitePath(
	site: string,
	watchedRoot: string,
	filename: string | null | undefined,
): string | null;
