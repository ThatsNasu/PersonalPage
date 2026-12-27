// The projects tree, built from the public groups and projects of the GitLab instance that
// the owner owns, and kept for a few minutes; when the API cannot be reached the
// last state is served. Visitors' browsers only talk to the site.
import { env } from '$env/dynamic/private';
import type { ProjectNode } from '$lib/projects';

export const instance = 'https://gitlab.thatsnasu.dev';
/** The personal namespace; its public projects get their own top-level entry. */
export const owner = 'thatsnasu';

/**
 * A read-only token of the owner (scope `read_api`), set by the environment of the deployment.
 * With it the lists contain only what the owner owns; it stays on the server and is used for
 * these two lists only. Without it (local work) every public group and project is listed.
 */
const token = env.GITLAB_TOKEN;
const owned = token ? '&min_access_level=50' : '';

const interval = 5 * 60 * 1000;
const maxPages = 50;

type Fetch = typeof fetch;

type GitLabGroup = { full_path: string; name: string; description: string; web_url: string };
type GitLabProject = {
	path: string;
	path_with_namespace: string;
	issues_enabled?: boolean;
	name: string;
	description: string | null;
	web_url: string;
	namespace: { kind: string; full_path: string };
};

async function readAll<T>(fetcher: Fetch, path: string): Promise<T[]> {
	const all: T[] = [];
	let page = '1';
	for (let n = 0; page && n < maxPages; n += 1) {
		const sep = path.includes('?') ? '&' : '?';
		const response = await fetcher(`${instance}/api/v4/${path}${sep}per_page=100&page=${page}`, {
			signal: AbortSignal.timeout(10_000),
			headers: token ? { 'PRIVATE-TOKEN': token } : undefined
		});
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

let cache: { tree: ProjectNode[]; readAt: number } | null = null;

export async function projectTree(fetcher: Fetch): Promise<ProjectNode[]> {
	if (cache && Date.now() - cache.readAt < interval) return cache.tree;
	try {
		const [groups, projects] = await Promise.all([
			readAll<GitLabGroup>(fetcher, `groups?visibility=public${owned}`),
			readAll<GitLabProject>(fetcher, `projects?visibility=public${owned}`)
		]);
		cache = { tree: buildTree(groups, projects), readAt: Date.now() };
	} catch (e) {
		if (!cache) throw e;
	}
	return cache.tree;
}
