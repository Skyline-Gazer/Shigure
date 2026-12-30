export interface WorkerEnv {
	ASSETS: { fetch: (request: Request) => Promise<Response> };
	GITHUB_CACHE?: KVNamespace;
	GITHUB_TOKEN?: string;
	ANIME_CACHE?: R2Bucket;
	MAL_CLIENT_ID?: string;
	BANGUMI_ACCESS_TOKEN?: string;
	AGW_UPSTREAM_BGM?: string;
	AGW_UPSTREAM_MAL?: string;
	AGW_SYNC_SECRET?: string;
	BGM_PUBLIC_GC_DRY_RUN?: string;
	INTEGRATION_PREVIEW?: string;
	BGM_PUBLIC_LAYER_ROOT?: string;
}