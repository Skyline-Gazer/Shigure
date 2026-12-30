<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18nClient } from "@i18n/translation-client";
import Icon from "@/components/common/Icon.svelte";
import { onMount } from "svelte";

export let markdownUrl = "";

let open = false;
let copied = false;
let rootEl: HTMLDivElement;

function toggle() {
	open = !open;
}

function onDocumentClick(event: MouseEvent) {
	if (!open || !rootEl) return;
	if (event.target instanceof Node && !rootEl.contains(event.target)) {
		open = false;
	}
}

onMount(() => {
	document.addEventListener("click", onDocumentClick);
	return () => document.removeEventListener("click", onDocumentClick);
});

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

<div class="relative z-[200]" bind:this={rootEl}>
	<button
		type="button"
		class="inline-flex items-center gap-1 px-3 py-2 text-sm rounded-lg border border-(--line-divider) hover:bg-(--enter-btn-bg) transition-colors"
		on:click={toggle}
		aria-expanded={open}
	>
		<Icon icon="material-symbols:markdown-outline" class="text-lg shrink-0" />
		<span>Markdown</span>
		<Icon icon="material-symbols:expand-more-rounded" class="text-lg shrink-0" />
	</button>
	{#if open}
		<div
			class="absolute right-0 mt-2 z-[210] min-w-44 rounded-lg border border-(--line-divider) bg-(--card-bg) shadow-lg p-1 isolate"
			role="menu"
		>
			<a
				href={markdownUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="flex items-center gap-2 px-3 py-2 text-sm rounded-md hover:bg-(--enter-btn-bg)"
			>
				<Icon icon="material-symbols:visibility-outline" class="text-lg shrink-0" />
				{i18nClient(I18nKey.viewMarkdown)}
			</a>
			<button
				type="button"
				class="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-md hover:bg-(--enter-btn-bg) text-left"
				on:click={copyMarkdown}
			>
				<Icon icon="material-symbols:content-copy-outline" class="text-lg shrink-0" />
				{copied ? i18nClient(I18nKey.copied) : i18nClient(I18nKey.copyMarkdown)}
			</button>
			<button
				type="button"
				class="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-md hover:bg-(--enter-btn-bg) text-left"
				on:click={downloadMarkdown}
			>
				<Icon icon="material-symbols:download-rounded" class="text-lg shrink-0" />
				{i18nClient(I18nKey.downloadMarkdown)}
			</button>
		</div>
	{/if}
</div>