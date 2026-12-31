export interface ReadingTimeEstimate {
	words: number;
	minutes: number;
	cjkCount: number;
	latinWordCount: number;
}

export function estimateReadingTime(text: string): ReadingTimeEstimate;
export function remarkReadingTime(): (
	tree: unknown,
	file: { data: { astro: { frontmatter: Record<string, unknown> } } },
) => void;
