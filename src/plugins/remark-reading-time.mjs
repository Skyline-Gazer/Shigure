// biome-ignore lint/suspicious/noShadowRestrictedNames: <toString from mdast-util-to-string>
import { toString } from "mdast-util-to-string";

const CJK_CHAR_RE =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
const NON_CJK_WORD_RE = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

const CJK_CHARS_PER_MINUTE = 300;
const LATIN_WORDS_PER_MINUTE = 200;

/**
 * Locale-aware reading time and word/character count estimator.
 * Counts CJK characters (Han/Kana/Hangul) at ~300 chars/min and non-CJK words
 * at ~200 words/min instead of relying on English whitespace-only tokenization.
 */
export function estimateReadingTime(text) {
	const cjkMatches = text.match(CJK_CHAR_RE);
	const cjkCount = cjkMatches ? cjkMatches.length : 0;
	const withoutCjk = text.replace(CJK_CHAR_RE, " ");
	const latinMatches = withoutCjk.match(NON_CJK_WORD_RE);
	const latinWordCount = latinMatches ? latinMatches.length : 0;

	const words = cjkCount + latinWordCount;
	const rawMinutes =
		cjkCount / CJK_CHARS_PER_MINUTE + latinWordCount / LATIN_WORDS_PER_MINUTE;
	const minutes = Math.max(1, Math.round(rawMinutes));
	return { words, minutes, cjkCount, latinWordCount };
}

export function remarkReadingTime() {
	return (tree, { data }) => {
		const textOnPage = toString(tree);
		const { words, minutes } = estimateReadingTime(textOnPage);
		data.astro.frontmatter.minutes = minutes;
		data.astro.frontmatter.words = words;
	};
}
