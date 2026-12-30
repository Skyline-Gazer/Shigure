import { routeInfo } from "@/i18n/ui-locale-core";

/** Client-safe home route check (no server config imports). */
export function isHomePage(pathname: string): boolean {
	if (routeInfo(pathname).path === "/") return true;
	const baseUrl = import.meta.env.BASE_URL || "/";
	const baseUrlNoSlash = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
	if (pathname === baseUrl) return true;
	if (pathname === baseUrlNoSlash) return true;
	if (pathname === "/") return true;
	return false;
}
