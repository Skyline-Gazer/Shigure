<script lang="ts">
import Icon from "@/components/common/Icon.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18nClient } from "@i18n/translation-client";

export let markdownUrl: string = "";

let open = false;
let copied = false;

function toggle() {
	open = !open;
}

async function copyMarkdown() {
	try {
		const res = await fetch(markdownUrl);
		const text = await res.text();
		await navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => {
			copied = false;
		}, 2000);
	} catch {
		/* ignore */
	}
}

function downloadMarkdown() {
	const a = document.createElement("a");
	a.href = markdownUrl;
	a.download = "";
	a.rel = "noopener";
	a.click();
}
</script>

<div class="relative">
	<button
		type="button"
		class="inline-flex items-center gap-1 px-3 py-2 text-sm rounded-lg border border-(--line-divider) hover:bg-(--enter-btn-bg) transition-colors"
		on:click={toggle}
		aria-expanded={open}
	>
		<Icon icon="material-symbols:markdown-outline" />
		<span>Markdown</span>
		<Icon icon="material-symbols:expand-more-rounded" />
	</button>
	{#if open}
		<div
			class="absolute right-0 mt-2 z-[120] min-w-44 rounded-lg border border-(--line-divider) bg-(--card-bg) shadow-lg p-1"
		>
			<a
				href={markdownUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="flex items-center gap-2 px-3 py-2 text-sm rounded-md hover:bg-(--enter-btn-bg)"
			>
				<Icon icon="material-symbols:visibility-outline" />
				{i18nClient(I18nKey.viewMarkdown)}
			</a>
			<button
				type="button"
				class="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-md hover:bg-(--enter-btn-bg) text-left"
				on:click={copyMarkdown}
			>
				<Icon icon="material-symbols:content-copy-outline" />
				{copied ? i18nClient(I18nKey.copied) : i18nClient(I18nKey.copyMarkdown)}
			</button>
			<button
				type="button"
				class="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-md hover:bg-(--enter-btn-bg) text-left"
				on:click={downloadMarkdown}
			>
				<Icon icon="material-symbols:download-outline" />
				{i18nClient(I18nKey.downloadMarkdown)}
			</button>
		</div>
	{/if}
</div>