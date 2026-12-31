import type { CollectionEntry } from "astro:content";
import { languageKey } from "@/i18n/ui";
import type { SiteConfig } from "@/types/siteConfig";
import type {
	ResolvedTaxonomyTerm,
	TaxonomyKind,
	TaxonomyTerm,
	VocabTerm,
} from "@/types/taxonomy";
import { siteLangToContentLocale } from "@/utils/post-translation-identity";
import {
	normalizeTaxonomyString,
	normalizeTaxonomyStringList,
	taxonomyLookupKey,
	taxonomyLookupKeyLocaleAgnostic,
} from "@/utils/taxonomy-normalize";
import {
	assertValidTermSlug,
	slugifyTaxonomyLabel,
} from "@/utils/taxonomy-slug";

export const UNCATEGORIZED_CATEGORY_ID = "category:uncategorized";
export const UNCATEGORIZED_CATEGORY_SLUG = "uncategorized";

type PostTaxonomyData = Pick<
	CollectionEntry<"posts">["data"],
	"category" | "tags" | "lang"
>;

type PostRow = {
	id: string;
	data: PostTaxonomyData;
	contentLocale: string;
};

type LookupMaps = Record<TaxonomyKind, Map<string, TaxonomyTerm>>;

function registerLookup(
	term: TaxonomyTerm,
	key: string,
	lookup: LookupMaps,
): void {
	if (!key) return;
	const kindLookup = lookup[term.kind];
	if (kindLookup.has(key) && kindLookup.get(key)?.id !== term.id) {
		throw new Error(
			`Taxonomy lookup conflict for ${term.kind} "${key}": maps to both ${kindLookup.get(key)?.id} and ${term.id}`,
		);
	}
	kindLookup.set(key, term);
	term.lookupKeys.add(key);
}

function createTerm(
	kind: TaxonomyKind,
	id: string,
	slug: string,
	registered: boolean,
	names: Record<string, string>,
): TaxonomyTerm {
	assertValidTermSlug(slug, `${kind} term ${id}`);
	return {
		kind,
		id,
		slug,
		names: { ...names },
		lookupKeys: new Set(),
		registered,
	};
}

function addName(term: TaxonomyTerm, locale: string, label: string): void {
	const loc = languageKey(locale.replace("_", "-"));
	const value = normalizeTaxonomyString(label);
	if (!value) return;
	if (!term.names[loc]) term.names[loc] = value;
}

function registerVocabTerm(
	kind: TaxonomyKind,
	vocab: VocabTerm,
	termsById: Map<string, TaxonomyTerm>,
	lookup: LookupMaps,
): void {
	const slug = vocab.slug?.trim() || slugifyTaxonomyLabel(vocab.id);
	const term = createTerm(kind, vocab.id, slug, true, vocab.names ?? {});
	if (termsById.has(term.id)) {
		throw new Error(`Duplicate taxonomy id "${term.id}" in ${kind} vocabulary`);
	}
	termsById.set(term.id, term);

	for (const [locale, label] of Object.entries(term.names)) {
		registerLookup(term, taxonomyLookupKey(label, locale), lookup);
		registerLookup(term, taxonomyLookupKeyLocaleAgnostic(label), lookup);
	}
	for (const alias of vocab.aliases ?? []) {
		registerLookup(term, taxonomyLookupKeyLocaleAgnostic(alias), lookup);
	}
	for (const [locale, label] of Object.entries(vocab.strings ?? {})) {
		registerLookup(term, taxonomyLookupKey(label, locale), lookup);
		registerLookup(term, taxonomyLookupKeyLocaleAgnostic(label), lookup);
		addName(term, locale, label);
	}
}

function nextAutoId(kind: TaxonomyKind, slug: string): string {
	return `${kind}:${slug}`;
}

function slugOwnerKey(kind: TaxonomyKind, slug: string): string {
	return `${kind}\0${slug}`;
}

function ensureAutoTerm(
	kind: TaxonomyKind,
	label: string,
	contentLocale: string,
	termsById: Map<string, TaxonomyTerm>,
	lookup: LookupMaps,
	slugOwners: Map<string, string>,
): TaxonomyTerm {
	const kindLookup = lookup[kind];
	const locKey = taxonomyLookupKey(label, contentLocale);
	const existing = kindLookup.get(locKey);
	if (existing) return existing;

	const slug = slugifyTaxonomyLabel(label);
	if (!slug) {
		throw new Error(`Cannot derive slug for empty ${kind} label`);
	}
	const ownerId = slugOwners.get(slugOwnerKey(kind, slug));
	if (ownerId) {
		throw new Error(
			`Taxonomy slug conflict for ${kind} label "${label}" (${contentLocale}): slug "${slug}" is already used by term "${ownerId}". Register an explicit vocabulary mapping or change the label/slug.`,
		);
	}

	const id = nextAutoId(kind, slug);
	if (termsById.has(id)) {
		throw new Error(
			`Taxonomy id conflict for ${kind} "${label}": auto id "${id}" already exists`,
		);
	}

	const term = createTerm(kind, id, slug, false, {
		[languageKey(contentLocale.replace("_", "-"))]: label,
	});
	termsById.set(id, term);
	slugOwners.set(slugOwnerKey(kind, slug), id);
	registerLookup(term, locKey, lookup);
	return term;
}

function ensureUncategorized(
	termsById: Map<string, TaxonomyTerm>,
	lookup: LookupMaps,
	slugOwners: Map<string, string>,
): TaxonomyTerm {
	if (termsById.has(UNCATEGORIZED_CATEGORY_ID)) {
		return termsById.get(UNCATEGORIZED_CATEGORY_ID)!;
	}
	const term = createTerm(
		"category",
		UNCATEGORIZED_CATEGORY_ID,
		UNCATEGORIZED_CATEGORY_SLUG,
		true,
		{},
	);
	termsById.set(term.id, term);
	slugOwners.set(slugOwnerKey("category", term.slug), term.id);
	registerLookup(
		term,
		taxonomyLookupKeyLocaleAgnostic("__uncategorized__"),
		lookup,
	);
	return term;
}

function resolveStringImpl(
	kind: TaxonomyKind,
	raw: string,
	contentLocale: string,
	termsById: Map<string, TaxonomyTerm>,
	lookup: LookupMaps,
	slugOwners: Map<string, string>,
): TaxonomyTerm {
	const label = normalizeTaxonomyString(raw);
	if (kind === "category" && !label) {
		return termsById.get(UNCATEGORIZED_CATEGORY_ID)!;
	}
	if (!label) {
		throw new Error(`Cannot resolve empty ${kind} label`);
	}
	const kindLookup = lookup[kind];
	const locKey = taxonomyLookupKey(label, contentLocale);
	const aliasHit = kindLookup.get(taxonomyLookupKeyLocaleAgnostic(label));
	if (aliasHit) return aliasHit;
	const hit = kindLookup.get(locKey);
	if (hit) return hit;
	return ensureAutoTerm(
		kind,
		label,
		contentLocale,
		termsById,
		lookup,
		slugOwners,
	);
}

function warmRegistryFromPosts(
	posts: PostRow[],
	resolve: (kind: TaxonomyKind, raw: string, locale: string) => TaxonomyTerm,
): void {
	for (const post of posts) {
		const locale = post.contentLocale;
		const category = normalizeTaxonomyString(post.data.category);
		if (category) resolve("category", category, locale);
		for (const tag of normalizeTaxonomyStringList(post.data.tags)) {
			resolve("tag", tag, locale);
		}
	}
}

function assertSlugUniqueness(terms: TaxonomyTerm[]): void {
	const byKindSlug = new Map<string, string>();
	for (const term of terms) {
		const key = `${term.kind}\0${term.slug}`;
		const prior = byKindSlug.get(key);
		if (prior && prior !== term.id) {
			throw new Error(
				`Taxonomy slug conflict for ${term.kind} "/${term.slug}/": terms "${prior}" and "${term.id}" share the same slug`,
			);
		}
		byKindSlug.set(key, term.id);
	}
}

export type TaxonomyRegistry = {
	termsById: Map<string, TaxonomyTerm>;
	getTerm(id: string): TaxonomyTerm | undefined;
	getBySlug(kind: TaxonomyKind, slug: string): TaxonomyTerm | undefined;
	resolveString(
		kind: TaxonomyKind,
		raw: string,
		contentLocale: string,
	): TaxonomyTerm;
	resolvePostCategory(post: PostRow): TaxonomyTerm;
	resolvePostTags(post: PostRow): TaxonomyTerm[];
	listTerms(kind: TaxonomyKind): TaxonomyTerm[];
};

export function buildTaxonomyRegistry(
	posts: PostRow[],
	vocab: Record<TaxonomyKind, VocabTerm[]>,
): TaxonomyRegistry {
	const termsById = new Map<string, TaxonomyTerm>();
	const lookup: LookupMaps = {
		category: new Map(),
		tag: new Map(),
	};
	const slugOwners = new Map<string, string>();

	for (const kind of ["category", "tag"] as const) {
		for (const entry of vocab[kind]) {
			registerVocabTerm(kind, entry, termsById, lookup);
			const registered = termsById.get(entry.id)!;
			slugOwners.set(slugOwnerKey(kind, registered.slug), entry.id);
		}
	}

	ensureUncategorized(termsById, lookup, slugOwners);

	const resolveString = (
		kind: TaxonomyKind,
		raw: string,
		contentLocale: string,
	): TaxonomyTerm =>
		resolveStringImpl(kind, raw, contentLocale, termsById, lookup, slugOwners);

	warmRegistryFromPosts(posts, resolveString);

	assertSlugUniqueness([...termsById.values()]);

	return {
		termsById,
		getTerm(id: string) {
			return termsById.get(id);
		},
		getBySlug(kind: TaxonomyKind, slug: string) {
			const normalized = slug.trim().toLowerCase();
			for (const term of termsById.values()) {
				if (term.kind === kind && term.slug === normalized) return term;
			}
			return undefined;
		},
		resolveString,
		resolvePostCategory(post: PostRow) {
			return resolveString(
				"category",
				post.data.category ?? "",
				post.contentLocale,
			);
		},
		resolvePostTags(post: PostRow) {
			return normalizeTaxonomyStringList(post.data.tags).map((tag) =>
				resolveString("tag", tag, post.contentLocale),
			);
		},
		listTerms(kind: TaxonomyKind) {
			return [...termsById.values()].filter((t) => t.kind === kind);
		},
	};
}

export function toResolved(term: TaxonomyTerm): ResolvedTaxonomyTerm {
	return {
		kind: term.kind,
		id: term.id,
		slug: term.slug,
		names: term.names,
	};
}

export function termDisplayName(
	term: Pick<TaxonomyTerm, "names" | "slug">,
	uiLocale: string,
	defaultLang: SiteConfig["lang"],
): string {
	const ui = languageKey(uiLocale.replace("_", "-"));
	const fallback = siteLangToContentLocale(defaultLang);
	if (term.names[ui]) return term.names[ui];
	if (term.names[fallback]) return term.names[fallback];
	const first = Object.values(term.names)[0];
	return first ?? term.slug;
}

export function postsWithContentLocales(
	posts: CollectionEntry<"posts">[],
	getContentLocale: (post: CollectionEntry<"posts">) => string,
): PostRow[] {
	return posts.map((post) => ({
		id: post.id,
		data: post.data,
		contentLocale: getContentLocale(post),
	}));
}
