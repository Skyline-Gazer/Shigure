import { describe, expect, it, vi } from "vitest";
import { routeInfo, UI_LANGUAGE_STORAGE_KEY, uiPath } from "./ui";
import { resolveUiLanguageNavigation } from "./ui-language";

describe("uiPath", () => {
	it("matches home, pagination, archive, and search", () => {
		expect(uiPath("/")).toBe(true);
		expect(uiPath("/2/")).toBe(true);
		expect(uiPath("/archive/")).toBe(true);
		expect(uiPath("/search/")).toBe(true);
		expect(uiPath("/about/")).toBe(true);
		expect(uiPath("/{page}/")).toBe(true);
		expect(uiPath("/projects/")).toBe(true);
		expect(uiPath("/bangumi/")).toBe(true);
		expect(uiPath("/myanimelist/")).toBe(false);
		expect(uiPath("/posts/demo/")).toBe(false);
		expect(uiPath("/projects/demo/")).toBe(false);
	});
});

describe("routeInfo", () => {
	it("splits locale prefix from localized UI routes", () => {
		expect(routeInfo("/en/archive/")).toEqual({
			prefix: "en",
			path: "/archive/",
		});
		expect(routeInfo("/posts/foo/")).toEqual({
			prefix: "",
			path: "/posts/foo/",
		});
	});
});

describe("resolveUiLanguageNavigation", () => {
	it("navigates between localized UI routes", () => {
		const nav = resolveUiLanguageNavigation(
			"ja",
			{ pathname: "/en/search/", search: "?q=a", hash: "" },
			"",
		);
		expect(nav).toEqual({ kind: "assign", href: "/ja/search/?q=a" });
	});

	it("navigates taxonomy term pages using embedded locale page counts", () => {
		vi.stubGlobal("document", {
			getElementById: (id: string) => {
				if (id !== "swup-container") return null;
				return {
					dataset: {
						taxonomyLocaleMaxPages: JSON.stringify({
							"zh-cn": 2,
							en: 1,
						}),
					},
				};
			},
		});
		const store = new Map<string, string>();
		vi.stubGlobal("localStorage", {
			setItem: (key: string, value: string) => store.set(key, value),
			getItem: (key: string) => store.get(key) ?? null,
		});
		const nav = resolveUiLanguageNavigation(
			"en",
			{ pathname: "/categories/demo/2/", search: "", hash: "" },
			"",
		);
		expect(nav).toEqual({ kind: "assign", href: "/en/categories/demo/" });
		vi.unstubAllGlobals();
	});

	it("falls back to term page 1 when taxonomy locale map is missing", () => {
		vi.stubGlobal("document", {
			getElementById: () => ({ dataset: {} }),
		});
		const store = new Map<string, string>();
		vi.stubGlobal("localStorage", {
			setItem: (key: string, value: string) => store.set(key, value),
			getItem: (key: string) => store.get(key) ?? null,
		});
		const nav = resolveUiLanguageNavigation(
			"en",
			{ pathname: "/categories/demo/2/", search: "", hash: "" },
			"",
		);
		expect(nav).toEqual({ kind: "assign", href: "/en/categories/demo/" });
		vi.unstubAllGlobals();
	});

	it("reloads post pages instead of sending readers to home", () => {
		const store = new Map<string, string>();
		vi.stubGlobal("localStorage", {
			setItem: (key: string, value: string) => store.set(key, value),
			getItem: (key: string) => store.get(key) ?? null,
		});
		const nav = resolveUiLanguageNavigation(
			"en",
			{ pathname: "/posts/markdown-extended/", search: "", hash: "" },
			"",
		);
		expect(nav).toEqual({ kind: "reload" });
		expect(store.get(UI_LANGUAGE_STORAGE_KEY)).toBe("en");
		vi.unstubAllGlobals();
	});
});
