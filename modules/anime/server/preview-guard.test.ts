import { describe, expect, it } from "vitest";
import {
	assertAgwWritesAllowed,
	isIntegrationPreview,
	setIntegrationPreviewActive,
} from "./preview-guard";

describe("preview-guard", () => {
	it("detects INTEGRATION_PREVIEW var", () => {
		expect(isIntegrationPreview({ INTEGRATION_PREVIEW: "1" })).toBe(true);
		expect(isIntegrationPreview({})).toBe(false);
	});

	it("blocks writes when preview active", () => {
		setIntegrationPreviewActive(true);
		expect(() => assertAgwWritesAllowed()).toThrow(/INTEGRATION_PREVIEW/);
		setIntegrationPreviewActive(false);
		expect(() => assertAgwWritesAllowed()).not.toThrow();
	});
});