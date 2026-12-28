import type { UserSubjectCollection } from "@/types/bangumi";
import type { MalListItem } from "@/types/mal";
import type { NsfwMode } from "@/types/nsfw";

const NSFW_KEYWORDS = [
	"Hentai",
	"Ecchi",
	"えっち",
	"エッチ",
	"NSFW",
	"R18",
	"R-18",
	"18禁",
	"黄油",
	"卖肉",
	"成人",
	"成人向け",
	"エロ",
];

export function isMalNsfw(item: MalListItem): boolean {
	return (item.node?.genres ?? []).some((g) => NSFW_KEYWORDS.includes(g.name));
}

/** Official Bangumi `subject.nsfw` only (`true` = NSFW). Used for blur. */
export function isBangumiNsfw(item: UserSubjectCollection): boolean {
	return item.subject?.nsfw === true;
}

/** Hide mode: only `false` is shown; `true` and unknown (`null` / missing) are hidden. */
export function filterBangumiNsfw(
	items: UserSubjectCollection[],
	mode: NsfwMode,
): UserSubjectCollection[] {
	if (mode !== "hide") return items;
	return items.filter((x) => x.subject?.nsfw === false);
}

export function filterNsfw<T>(
	items: T[],
	mode: NsfwMode,
	isNsfw: (x: T) => boolean,
): T[] {
	return mode === "hide" ? items.filter((x) => !isNsfw(x)) : items;
}
