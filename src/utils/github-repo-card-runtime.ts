import {
	readClientJsonCache,
	removeClientJsonCache,
	writeClientJsonCache,
} from "@/utils/client-json-cache";
import { fetchGhcResource } from "@/utils/ghc-fetch";
import { formatCount } from "@/utils/github-card-utils";
import {
	type GithubRepoPayload,
	planRepoCardRefresh,
	REVOKED_REPO_TEXT,
	type RepoCardTextSnapshot,
} from "@/utils/github-repo-card-client";

const CACHE_KEY_PREFIX = "firefly-ghc:";
const CACHE_TTL = 30 * 60 * 1000;

const inflight = new Map<
	string,
	Promise<import("@/utils/ghc-fetch").GhcClientResult<GithubRepoPayload>>
>();

let booted = false;

function captureStaticText(card: Element): RepoCardTextSnapshot {
	const initialText = (selector: string) =>
		card.querySelector(selector)?.textContent ?? "";
	return {
		stars: initialText(".gc-stars"),
		forks: initialText(".gc-forks"),
		description: initialText(".gc-description"),
		language: initialText(".gc-language"),
		license: initialText(".gc-license"),
	};
}

function applyText(card: Element, text: RepoCardTextSnapshot): void {
	const setText = (selector: string, value: string) => {
		const el = card.querySelector(selector);
		if (el) el.textContent = value;
	};
	setText(".gc-stars", text.stars);
	setText(".gc-forks", text.forks);
	setText(".gc-description", text.description);
	setText(".gc-language", text.language);
	setText(".gc-license", text.license);
}

function applyAvatar(card: Element, avatarId: string): void {
	const avatar = card.querySelector<HTMLElement>(".gc-avatar");
	if (!avatar) return;
	const url = `/ghc/i/${avatarId}`;
	avatar.style.backgroundImage = `url("${url}")`;
	avatar.style.backgroundColor = "transparent";
}

function applyData(card: Element, data: GithubRepoPayload): void {
	applyText(card, {
		stars: formatCount(data.stargazers_count),
		forks: formatCount(data.forks),
		description:
			data.description?.replace(/:[a-zA-Z0-9_]+:/g, "") ||
			"Description not set",
		language: data.language ?? "Unavailable",
		license: data.license?.spdx_id || "no-license",
	});
	card.classList.remove(
		"fetch-waiting",
		"fetch-error",
		"fetch-revoked",
		"fetch-stale",
	);
}

function applyRevoked(card: Element): void {
	applyText(card, REVOKED_REPO_TEXT);
	card.classList.add("fetch-revoked", "fetch-error");
	card.classList.remove("fetch-waiting", "fetch-stale");
}

function applyStatic(card: Element, snapshot: RepoCardTextSnapshot): void {
	applyText(card, snapshot);
	card.classList.remove("fetch-waiting", "fetch-revoked", "fetch-stale");
	card.classList.add("fetch-error");
}

function enhanceCard(card: HTMLElement): void {
	const repoId = card.getAttribute("data-ghc-repo");
	const avatarId = card
		.querySelector<HTMLElement>(".gc-avatar")
		?.getAttribute("data-ghc-avatar");
	if (!repoId) return;

	const staticFallback = captureStaticText(card);
	if (avatarId) applyAvatar(card, avatarId);

	const cached = readClientJsonCache<GithubRepoPayload>(
		CACHE_KEY_PREFIX,
		repoId,
		CACHE_TTL,
	);
	if (cached.fresh) applyData(card, cached.fresh);

	let promise = inflight.get(repoId);
	if (!promise) {
		const pending = fetchGhcResource<GithubRepoPayload>(`/ghc/i/${repoId}`);
		inflight.set(repoId, pending);
		pending.finally(() => inflight.delete(repoId));
		promise = pending;
	}

	if (!cached.fresh) card.classList.add("fetch-waiting");
	promise.then((result) => {
		const plan = planRepoCardRefresh(result);
		if (plan.action === "apply") {
			writeClientJsonCache(CACHE_KEY_PREFIX, repoId, plan.data);
			applyData(card, plan.data);
			return;
		}
		if (plan.action === "revoked") {
			removeClientJsonCache(CACHE_KEY_PREFIX, repoId);
			applyRevoked(card);
			return;
		}
		if (plan.action === "static") {
			if (cached.stale) {
				applyData(card, cached.stale.data);
				card.classList.add("fetch-stale");
				return;
			}
			removeClientJsonCache(CACHE_KEY_PREFIX, repoId);
			applyStatic(card, staticFallback);
			return;
		}
		card.classList.remove("fetch-waiting");
	});
}

function enhanceCards(): void {
	document
		.querySelectorAll<HTMLElement>(".card-github[data-ghc-repo]")
		.forEach((card) => {
			enhanceCard(card);
		});
}

export function bootGithubRepoCards(): void {
	enhanceCards();
	if (booted) return;
	booted = true;
}
