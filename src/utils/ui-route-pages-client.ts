import { siteConfig } from "@/config/browser";
import {
	stripRoutePathSuffix,
	UI_ROUTE_SEGMENTS,
	UI_SEGMENT_PAGE_KEY,
	uiSegmentFromPath,
} from "@/utils/ui-route-pages-core";

export {
	stripRoutePathSuffix,
	UI_ROUTE_SEGMENTS,
	UI_SEGMENT_PAGE_KEY,
	uiSegmentFromPath,
} from "@/utils/ui-route-pages-core";

export function isUiRouteSegmentEnabled(
	segment: (typeof UI_ROUTE_SEGMENTS)[number],
): boolean {
	const key = UI_SEGMENT_PAGE_KEY[segment];
	if (!key) return true;
	return siteConfig.pages[key] !== false;
}

export function enabledUiRouteSegments(): (typeof UI_ROUTE_SEGMENTS)[number][] {
	return UI_ROUTE_SEGMENTS.filter((segment) =>
		isUiRouteSegmentEnabled(segment),
	);
}
