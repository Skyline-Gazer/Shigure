/** Pure checks for export-preview dist output (#94 WP01–02). */

export function countExportPostRefs(llmsBody: string): number {
	return llmsBody.match(/export-post/g)?.length ?? 0;
}

export function llmsListsPostTitle(body: string, title: string): boolean {
	return body.includes(title);
}

export function sitemapIndexesMarkdownMirrors(sitemapXml: string): boolean {
	return sitemapXml.includes(".md</loc>") || sitemapXml.includes(".md<");
}

export function pagefindIndexesMarkdownMirrorPath(
	pagefindMeta: string,
	samplePath = "export-post-01.md",
): boolean {
	return pagefindMeta.includes(samplePath);
}

/** EN llms must not surface ZH-only groups; default-locale llms should list them. */
export function assertMissingTranslationExportPolicy(opts: {
	defaultLlms: string;
	enLlms: string;
	zhOnlyTitle: string;
}): void {
	if (!llmsListsPostTitle(opts.defaultLlms, opts.zhOnlyTitle)) {
		throw new Error(
			`default llms.txt missing ZH-only fixture title "${opts.zhOnlyTitle}"`,
		);
	}
	if (llmsListsPostTitle(opts.enLlms, opts.zhOnlyTitle)) {
		throw new Error(
			"en llms.txt must not list ZH-only export-missing-en group",
		);
	}
}

export function assertNoCrossLocaleFakeTranslation(opts: {
	enLlms: string;
	enRichMd: string;
}): void {
	if (
		opts.enLlms.includes("Export rich features") &&
		!opts.enLlms.includes("(EN)")
	) {
		throw new Error(
			"en llms.txt shows default-language rich title instead of EN",
		);
	}
	if (opts.enRichMd.includes("Rich EN only body") === false) {
		throw new Error("en rich-features.md mirror missing EN-only body");
	}
	if (opts.enRichMd.includes("graph LR")) {
		throw new Error(
			"en mirror must not reuse ZH mermaid source as fake translation",
		);
	}
}
