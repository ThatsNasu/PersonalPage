// The cache of the projects page. On a cold start it is filled once: the lists of all groups
// and projects, then the issues of every repository, one request after the other, each kept
// to the rate limit of the instance (see `request` in gitlab.ts). After that first fill a
// worker takes the next scan task from a queue every few seconds, runs it and puts it back at
// the end. Every group and every repository is a scan task: scanning a group reads its
// subgroups and repositories again, scanning a repository reads its issues again. The root
// of the instance is a task as well, so that a new top-level group is found. A scan that
// fails keeps the last state. Only a request during the first fill waits for it; every other
// request reads the cache.
import {
	buildTree,
	hasToken,
	owned,
	owner,
	readAll,
	type GitLabGroup,
	type GitLabProject
} from './gitlab';
import { readIssues, reasonOf, type Answer, type Snapshot } from './issues';
import type { ProjectNode } from '$lib/projects';

/** The pause between two scan tasks. */
const taskInterval = 5_000;
/** How many full cycles of the queue the average of a cycle is taken over. */
const measuredCycles = 10;

type Task = { kind: 'root' } | { kind: 'group'; path: string } | { kind: 'project'; path: string };

const groups = new Map<string, GitLabGroup>();
const projects = new Map<string, GitLabProject>();
const issues = new Map<string, { snapshot: Snapshot; failed: boolean }>();
let tree: ProjectNode[] = [];
const queue: Task[] = [];
// A full cycle of the queue is the time between two scans of the root, which never leaves it.
let rootScannedAt: number | null = null;
const cycles: number[] = [];

const warn = (what: string, error: unknown) =>
	console.error(`${new Date().toISOString()} warning ${what}: ${reasonOf(error)}`);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const parentOf = (path: string) => path.split('/').slice(0, -1).join('/');
const hasIssues = (project: GitLabProject) => project.issues_enabled !== false;

// A project belongs to the tree when its namespace is a group of it or the personal namespace.
const listed = (project: GitLabProject) =>
	project.namespace.kind === 'user'
		? project.namespace.full_path === owner
		: groups.has(project.namespace.full_path);

function rebuild() {
	tree = buildTree([...groups.values()], [...projects.values()]);
}

async function scanIssues(path: string) {
	try {
		issues.set(path, {
			snapshot: { issues: await readIssues(path), readAt: Date.now() },
			failed: false
		});
	} catch (error) {
		warn(`the issues of ${path} could not be read`, error);
		const old = issues.get(path);
		if (old) old.failed = true;
	}
}

/** Removes a group with everything below it, or a project, and its issues. */
function remove(path: string) {
	for (const key of [...groups.keys()])
		if (key === path || key.startsWith(`${path}/`)) groups.delete(key);
	for (const key of [...projects.keys()])
		if (key === path || key.startsWith(`${path}/`)) {
			projects.delete(key);
			issues.delete(key);
		}
}

/** Puts the found groups and projects in place of the children of `parent` that were known. */
function replaceChildren(
	parent: string,
	foundGroups: GitLabGroup[],
	foundProjects: GitLabProject[]
) {
	const groupPaths = new Set(foundGroups.map((group) => group.full_path));
	const projectPaths = new Set(foundProjects.map((project) => project.path_with_namespace));
	for (const key of [...groups.keys()])
		if (parentOf(key) === parent && !groupPaths.has(key)) remove(key);
	for (const [key, project] of [...projects])
		if (project.namespace.full_path === parent && !projectPaths.has(key)) remove(key);
	for (const group of foundGroups) {
		if (!groups.has(group.full_path)) queue.push({ kind: 'group', path: group.full_path });
		groups.set(group.full_path, group);
	}
	for (const project of foundProjects) {
		const path = project.path_with_namespace;
		if (!projects.has(path) && hasIssues(project)) queue.push({ kind: 'project', path });
		projects.set(path, project);
	}
	rebuild();
}

/** Runs one scan task; false when what it scans is gone, so the task leaves the queue. */
async function run(task: Task): Promise<boolean> {
	try {
		if (task.kind === 'root') {
			const now = Date.now();
			if (rootScannedAt !== null) {
				cycles.push(now - rootScannedAt);
				if (cycles.length > measuredCycles) cycles.shift();
			}
			rootScannedAt = now;
			const top = await readAll<GitLabGroup>(
				`groups?visibility=public&top_level_only=true${owned}`
			);
			replaceChildren('', top, []);
			return true;
		}
		if (task.kind === 'group') {
			if (task.path !== owner && !groups.has(task.path)) return false;
			if (task.path === owner) {
				const own = await readAll<GitLabProject>(
					`users/${owner}/projects?visibility=public${owned}`
				);
				replaceChildren(owner, [], own);
			} else {
				const id = encodeURIComponent(task.path);
				const [subgroups, inside] = await Promise.all([
					readAll<GitLabGroup>(`groups/${id}/subgroups?visibility=public${owned}`),
					readAll<GitLabProject>(
						`groups/${id}/projects?visibility=public&with_shared=false${owned}`
					)
				]);
				replaceChildren(task.path, subgroups, inside);
			}
			return true;
		}
		const project = projects.get(task.path);
		if (!project || !hasIssues(project)) return false;
		await scanIssues(task.path);
		return true;
	} catch (error) {
		warn(`the scan of ${task.kind === 'root' ? 'the root' : task.path} failed`, error);
		return true;
	}
}

async function work() {
	for (;;) {
		await sleep(taskInterval);
		const task = queue.shift();
		if (task && (await run(task))) queue.push(task);
	}
}

/** The first fill: every group and project, then the issues of every repository, one after the other. */
async function fill() {
	if (!hasToken) {
		console.error(
			`${new Date().toISOString()} warning GITLAB_TOKEN is not set: no group or project is listed`
		);
		return;
	}
	for (;;) {
		try {
			const [allGroups, allProjects] = await Promise.all([
				readAll<GitLabGroup>(`groups?visibility=public${owned}`),
				readAll<GitLabProject>(`projects?visibility=public${owned}`)
			]);
			for (const group of allGroups) groups.set(group.full_path, group);
			for (const project of allProjects.filter(listed))
				projects.set(project.path_with_namespace, project);
			break;
		} catch (error) {
			warn('the lists of groups and projects could not be read', error);
			await sleep(taskInterval);
		}
	}
	rebuild();
	for (const path of [...projects.keys()].sort())
		if (hasIssues(projects.get(path)!)) await scanIssues(path);

	queue.push({ kind: 'root' });
	for (const path of [...groups.keys()].sort()) queue.push({ kind: 'group', path });
	queue.push({ kind: 'group', path: owner });
	for (const path of [...projects.keys()].sort())
		if (hasIssues(projects.get(path)!)) queue.push({ kind: 'project', path });
}

let started: Promise<void> | null = null;

/** Starts the first fill and, after it, the worker; once. The promise ends with the first fill. */
export function start(): Promise<void> {
	if (!started) {
		started = fill().then(() => {
			void work();
		});
	}
	return started;
}

/** The tree of groups and projects; a request during the first fill waits for it. */
export async function projectTree(): Promise<ProjectNode[]> {
	await start();
	return tree;
}

/**
 * The issues of a scope: the merge of its projects. The state is as old as the oldest project
 * in it; it is stale when the last scan of any of them failed, and a project that was never
 * read is left out. No snapshot when none of them was ever read.
 */
export async function issuesOf(paths: string[]): Promise<Answer> {
	await start();
	const entries = paths.flatMap((path) => {
		const entry = issues.get(path);
		return entry ? [entry] : [];
	});
	const stale = entries.some((entry) => entry.failed) || entries.length < paths.length;
	if (paths.length > 0 && entries.length === 0) return { snapshot: null, stale };
	return {
		snapshot: {
			issues: entries.flatMap((entry) => entry.snapshot.issues),
			readAt: entries.length
				? Math.min(...entries.map((entry) => entry.snapshot.readAt))
				: Date.now()
		},
		stale
	};
}

/** The average of the last full cycles of the queue in milliseconds, and how many it is taken over; null before the first. */
export function cycle(): { average: number; cycles: number } | null {
	if (cycles.length === 0) return null;
	return {
		average: cycles.reduce((sum, ms) => sum + ms, 0) / cycles.length,
		cycles: cycles.length
	};
}
