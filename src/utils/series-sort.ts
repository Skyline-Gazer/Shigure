export type SeriesSortPost = {
	id: string;
	data: {
		title: string;
		published: Date;
		series: string;
		seriesOrder?: number;
		slug?: string;
	};
};

/**
 * 系列内排序：按 seriesOrder 升序，未设置者排最后；再按发布日期降序、标题兜底
 */
export function sortPostsBySeriesOrder(
	a: SeriesSortPost,
	b: SeriesSortPost,
): number {
	const ao = a.data.seriesOrder;
	const bo = b.data.seriesOrder;
	if (ao !== undefined && bo !== undefined) {
		if (ao !== bo) return ao - bo;
	} else if (ao === undefined && bo !== undefined) {
		return 1;
	} else if (ao !== undefined && bo === undefined) {
		return -1;
	}
	return (
		b.data.published.getTime() - a.data.published.getTime() ||
		a.data.title.localeCompare(b.data.title)
	);
}

/** Build series navigation model (SeriesNav / getSeriesPosts). */
export function buildSeriesNavModel<T extends SeriesSortPost>(
	allPosts: T[],
	currentPost: T,
): { seriesName: string; posts: T[]; currentIndex: number } | null {
	const seriesName = currentPost.data.series.trim();
	if (!seriesName) return null;
	const posts = allPosts.filter((p) => p.data.series.trim() === seriesName);
	posts.sort(sortPostsBySeriesOrder);
	const currentIndex = posts.findIndex((p) => p.id === currentPost.id);
	return { seriesName, posts, currentIndex };
}

export function seriesNeighbors<T extends SeriesSortPost>(
	posts: T[],
	currentIndex: number,
): { prev?: T; next?: T } {
	return {
		prev: currentIndex > 0 ? posts[currentIndex - 1] : undefined,
		next:
			currentIndex >= 0 && currentIndex < posts.length - 1
				? posts[currentIndex + 1]
				: undefined,
	};
}
