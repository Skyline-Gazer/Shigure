import { describe, expect, it } from "vitest";
import {
	isAnimeGatewayEnabled,
	resolveBangumiApiBase,
	resolveMalApiBase,
} from "./anime-gateway-url";

describe("anime-gateway-url", () => {
	it("uses same-origin gateway when enabled in siteConfig", () => {
		expect(isAnimeGatewayEnabled()).toBe(true);
		expect(resolveBangumiApiBase("dynamic")).toBe("/agw/bgm");
		expect(resolveMalApiBase()).toBe("/agw/mal/v2");
	});
});
