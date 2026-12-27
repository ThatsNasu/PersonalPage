// Reading the GitLab instance: the requests and their rate limit, the lists of groups and
// projects that the owner owns, and the tree built from them. The cache that keeps them is
// in cache.ts. Visitors' browsers only talk to the site.
import { env } from '$env/dynamic/private';
import type { ProjectNode } from '$lib/projects';

export const instance = 'https://gitlab.thatsnasu.dev';
/** The personal namespace; its public projects get their own top-level entry. */
export const owner = 'thatsnasu';

/**
 * A read-only token of the owner (scope `read_api`), set by the environment of the deployment.
 * The lists of groups and projects ask GitLab only for those the owner of the token owns
 * (`min_access_level=50`, the role Owner in their member lists), so a public group or project
 * of someone else never appears. Without the token nothing is listed: the member lists are
 * not readable anonymously. The token stays on the server and is used for these lists only.
 */
const token = env.GITLAB_TOKEN;
export const hasToken = Boolean(token);
export const owned = '&min_access_level=50';

const maxPages = 50;
/** How long one request may take. */
const timeout = 10_000;
/** How long to wait after a 429 that names no time. */
const defaultRetryAfter = 60_000;

export type GitLabGroup = { full_path: string; name: string; description: string; web_url: string };
export type GitLabProject = {
	path: string;
	path_with_namespace: string;
	issues_enabled?: boolean;
	name: string;
	description: string | null;
	web_url: string;
	namespace: { kind: string; full_path: string };
};

// No request goes out before this time: the rate limit of the instance says when. A 429 sets
// it to the time its Retry-After names, and an answer whose RateLimit-Remaining is 0 to the
// time its RateLimit-Reset names; an instance without rate limits sends neither.
let notBefore = 0;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A request to the API of the instance that keeps to its rate limit; a 429 is tried again, twice at most. */
export async function request(url: string, headers?: Record<string, string>): Promise<Response> {
	for (let attempt = 0; ; attempt += 1) {
		const wait = notBefore - Date.now();
		if (wait > 0) await sleep(wait);
		const response = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
		const reset = Number(response.headers.get('ratelimit-reset'));
		if (response.headers.get('ratelimit-remaining') === '0' && reset > 0)
			notBefore = Math.max(notBefore, reset * 1000);
		if (response.status !== 429 || attempt >= 2) return response;
		const after = Number(response.headers.get('retry-after'));
		notBefore = Date.now() + (after > 0 ? after * 1000 : defaultRetryAfter);
	}
}

/** Reads every page of a list of the API, with the token of the owner when there is one. */
export async function readAll<T>(path: string): Promise<T[]> {
	const all: T[] = [];
	let page = '1';
	for (let n = 0; page && n < maxPages; n += 1) {
		const sep = path.includes('?') ? '&' : '?';
		const response = await request(
			`${instance}/api/v4/${path}${sep}per_page=100&page=${page}`,
			token ? { 'PRIVATE-TOKEN': token } : undefined
		);
		if (!response.ok) throw new Error(`GitLab answered ${response.status}`);
		all.push(...((await response.json()) as T[]));
		page = response.headers.get('x-next-page') ?? '';
	}
	return all;
}

const byTitle = (a: ProjectNode, b: ProjectNode) => a.title.localeCompare(b.title);

function sortTree(nodes: ProjectNode[]): ProjectNode[] {
	for (const node of nodes) sortTree(node.children);
	// Groups first, then projects, each alphabetically.
	return nodes.sort((a, b) => (a.kind === b.kind ? byTitle(a, b) : a.kind === 'group' ? -1 : 1));
}

export function buildTree(groups: GitLabGroup[], projects: GitLabProject[]): ProjectNode[] {
	const byPath = new Map<string, ProjectNode>();
	const roots: ProjectNode[] = [];

	const me: ProjectNode = {
		slug: owner,
		path: owner,
		issues: false,
		title: owner,
		kind: 'group',
		description: '',
		webUrl: `${instance}/${owner}`,
		children: []
	};
	byPath.set(owner, me);

	// Parents before children, so every subgroup finds its parent.
	const sorted = [...groups].sort(
		(a, b) => a.full_path.split('/').length - b.full_path.split('/').length
	);
	for (const group of sorted) {
		const parts = group.full_path.split('/');
		const node: ProjectNode = {
			slug: parts.at(-1)!,
			path: group.full_path,
			issues: false,
			title: group.name,
			kind: 'group',
			description: group.description,
			webUrl: group.web_url,
			children: []
		};
		byPath.set(group.full_path, node);
		const parent = byPath.get(parts.slice(0, -1).join('/'));
		(parts.length === 1 ? roots : parent?.children)?.push(node);
	}

	for (const project of projects) {
		const ns = project.namespace;
		// Only the owner's personal namespace among user namespaces.
		if (ns.kind === 'user' && ns.full_path !== owner) continue;
		byPath.get(ns.full_path)?.children.push({
			slug: project.path,
			path: project.path_with_namespace,
			issues: project.issues_enabled !== false,
			title: project.name,
			kind: 'project',
			description: project.description ?? '',
			webUrl: project.web_url,
			children: []
		});
	}

	if (me.children.length) roots.push(me);
	return sortTree(roots);
}
