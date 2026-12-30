import type { SiteConfig } from "@/types/siteConfig";
import {
	getPostPermalinkSlug,
	getPostRouteSlugCandidates,
	getProjectRouteSlugCandidates,
} from "@/utils/content-permalink";
import {
	getPostContentLocale,
	getTranslationGroupKey,
} from "@/utils/post-translation-identity";

export type PostLike = {
	id: string;
	filePath: string;
	lang?: string;
	translationKey?: string;
	slug?: string;
	aliases?: string[];
};

export type PermalinkConflict = {
	locale: string;
	routeSlug: string;
	entries: { id: string; filePath: string }[];
};

export function findSameLocalePermalinkConflicts(
	posts: PostLike[],
	defaultLang: SiteConfig["lang"],
): PermalinkConflict[] {
	const map = new Map<
		string,
		Map<string, { id: string; filePath: string }[]>
	>();

	for (const post of posts) {
		const locale = getPostContentLocale(post.id, post.lang, defaultLang);
		const candidates = getPostRouteSlugCandidates(
			post.id,
			post.slug,
			post.aliases,
		);
		if (!map.has(locale)) map.set(locale, new Map());
		const localeMap = map.get(locale);
		for (const routeSlug of candidates) {
			const bucket = localeMap?.get(routeSlug) ?? [];
			bucket.push({ id: post.id, filePath: post.filePath });
			localeMap?.set(routeSlug, bucket);
		}
	}

	const conflicts: PermalinkConflict[] = [];
	for (const [locale, slugMap] of map) {
		for (const [routeSlug, entries] of slugMap) {
			const uniqueIds = new Set(entries.map((e) => e.id));
			if (uniqueIds.size <= 1) continue;
			conflicts.push({ locale, routeSlug, entries });
		}
	}
	return conflicts;
}

export type DuplicateTranslation = {
	locale: string;
	translationGroup: string;
	entries: { id: string; filePath: string }[];
};

export function findDuplicateTranslationsInGroup(
	posts: PostLike[],
	defaultLang: SiteConfig["lang"],
): DuplicateTranslation[] {
	const map = new Map<string, { id: string; filePath: string }[]>();
	for (const post of posts) {
		const locale = getPostContentLocale(post.id, post.lang, defaultLang);
		const group = getTranslationGroupKey(post.id, post.translationKey);
		const key = `${locale}\0${group}`;
		const bucket = map.get(key) ?? [];
		bucket.push({ id: post.id, filePath: post.filePath });
		map.set(key, bucket);
	}
	const duplicates: DuplicateTranslation[] = [];
	for (const [compound, entries] of map) {
		if (entries.length <= 1) continue;
		const [locale, translationGroup] = compound.split("\0");
		duplicates.push({ locale, translationGroup, entries });
	}
	return duplicates;
}

export function findProjectPermalinkConflicts(
	projects: {
		id: string;
		filePath: string;
		slug?: string;
		aliases?: string[];
	}[],
): { routeSlug: string; entries: { id: string; filePath: string }[] }[] {
	const slugMap = new Map<string, { id: string; filePath: string }[]>();
	for (const project of projects) {
		for (const routeSlug of getProjectRouteSlugCandidates(
			project.id,
			project.slug,
			project.aliases,
		)) {
			const bucket = slugMap.get(routeSlug) ?? [];
			bucket.push({ id: project.id, filePath: project.filePath });
			slugMap.set(routeSlug, bucket);
		}
	}
	const conflicts: {
		routeSlug: string;
		entries: { id: string; filePath: string }[];
	}[] = [];
	for (const [routeSlug, entries] of slugMap) {
		const uniqueIds = new Set(entries.map((e) => e.id));
		if (uniqueIds.size > 1) conflicts.push({ routeSlug, entries });
	}
	return conflicts;
}

export function buildPostSlugIndex(posts: PostLike[]): Set<string> {
	const slugs = new Set<string>();
	for (const post of posts) {
		slugs.add(getPostPermalinkSlug(post.id, post.slug));
		for (const c of getPostRouteSlugCandidates(
			post.id,
			post.slug,
			post.aliases,
		)) {
			slugs.add(c);
		}
	}
	return slugs;
}

export function buildProjectSlugIndex(
	projects: { id: string; slug?: string; aliases?: string[] }[],
): Set<string> {
	const slugs = new Set<string>();
	for (const project of projects) {
		for (const c of getProjectRouteSlugCandidates(
			project.id,
			project.slug,
			project.aliases,
		)) {
			slugs.add(c);
		}
	}
	return slugs;
}
