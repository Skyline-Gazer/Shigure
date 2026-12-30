<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import Icon from "@/components/common/Icon.svelte";
import { i18nClient } from "@/i18n/translation-client";

export let files: Array<{
	name: string;
	href: string;
	sha256?: string;
	size?: number;
	mime?: string;
}> = [];

let copied: string | null = null;

function formatSize(bytes?: number) {
	if (bytes == null) return "";
	if (bytes < 1024) return `${bytes} B`;
	return `${(bytes / 1024).toFixed(1)} KB`;
}

async function copyDigest(hash: string) {
	try {
		await navigator.clipboard.writeText(hash);
		copied = hash;
		setTimeout(() => {
			copied = null;
		}, 2000);
	} catch {
		/* ignore */
	}
}
</script>

<ul class="space-y-3 text-sm">
	{#each files as file}
		<li class="rounded-lg border border-(--line-divider) p-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<a
					href={file.href}
					class="text-(--primary) hover:underline font-medium"
					download
				>
					{file.name}
				</a>
				<span class="text-xs text-(--content-meta)">
					{file.mime ?? "application/octet-stream"} · {formatSize(file.size)}
				</span>
			</div>
			{#if file.sha256}
				<details class="mt-2">
					<summary class="cursor-pointer text-xs text-(--content-meta)">
						SHA-256
					</summary>
					<div class="flex items-start gap-2 mt-1">
						<code class="text-xs break-all flex-1">{file.sha256}</code>
						<button
							type="button"
							class="shrink-0 p-1 rounded hover:bg-(--enter-btn-bg)"
							title={i18nClient(I18nKey.copyLink)}
							on:click={() => copyDigest(file.sha256!)}
						>
							<Icon icon="material-symbols:content-copy-outline" />
						</button>
					</div>
					{#if copied === file.sha256}
						<span class="text-xs text-(--primary)">{i18nClient(I18nKey.copied)}</span>
					{/if}
				</details>
			{/if}
		</li>
	{/each}
</ul>