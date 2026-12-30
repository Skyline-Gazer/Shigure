export type AgwManifestBangumi = {
	userId: string;
	subjectTypes: number[];
};

export type AgwManifestMal = {
	username: string;
	kinds: Array<"anime" | "manga">;
};

export type AgwManifest = {
	version: 1;
	gatewayEnabled: boolean;
	syncIntervalHours: number;
	bangumi?: AgwManifestBangumi;
	mal?: AgwManifestMal;
};

export type AgwBindings = {
	ANIME_CACHE?: R2Bucket;
	MAL_CLIENT_ID?: string;
	BANGUMI_ACCESS_TOKEN?: string;
	AGW_UPSTREAM_BGM?: string;
	AGW_UPSTREAM_MAL?: string;
	AGW_SYNC_SECRET?: string;
	/** "1" (default) = dry-run only; "0" = allow bounded deletes after grace. */
	BGM_PUBLIC_GC_DRY_RUN?: string;
	/** When "1", block cron/sync and all R2 writes (integration preview Worker). */
	INTEGRATION_PREVIEW?: string;
	/** R2 key root for Bangumi public layer objects (default `public/bgm`). */
	BGM_PUBLIC_LAYER_ROOT?: string;
	/** When "1", portable writer clears Bangumi fetch cursor and partial pages. */
	AGW_RESET_SYNC?: string;
};

export type SnapshotPointer = {
	version: string;
	objectKey: string;
	complete: boolean;
	updatedAt: string;
	itemCount: number;
	inProgress?: boolean;
};

export type SyncCursor = {
	provider: "bgm" | "mal";
	phase: "fetch" | "images" | "publish";
	offset?: number;
	subjectType?: number;
	kind?: "anime" | "manga";
	partialObjectKey?: string;
	imageOffset?: number;
	budgetRemaining?: number;
};

export type AgwExecutionContext = {
	waitUntil: (promise: Promise<unknown>) => void;
};