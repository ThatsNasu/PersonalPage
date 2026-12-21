// The issues of public projects, read from the public GitLab API without a token and kept
// for five minutes; when the API cannot be reached the last state is shown with its time.
// The browser of a visitor talks to the site only. A scope (a group, or everything) is the
// merge of the issues of the projects below it.

export type Issue = {
	/** The path of the project the issue belongs to. */
	project: string;
	iid: number;
	title: string;
	state: string;
	labels: string[];
	webUrl: string;
	milestone: string | null;
};

export type Snapshot = {
	issues: Issue[];
	/** When it was read, in milliseconds since the epoch. */
	readAt: number;
};

/** What the page gets: the snapshot (none if the API was never reached) and whether it is older than the interval. */
export type Answer = { snapshot: Snapshot | null; stale: boolean };

export const interval = 5 * 60 * 1000;
const maxPages = 50;
/** Reads that run at the same time when a scope is merged. */
const parallel = 6;

type Fetch = (url: string, init?: { signal?: AbortSignal }) => Promise<Response>;

type GitLabIssue = {
	iid: number;
	title: string;
	state: string;
	labels?: string[];
	web_url: string;
	milestone?: { title?: string } | null;
};

/** Reads every issue of a project: open and closed, page by page. */
export async function readIssues(fetcher: Fetch, instance: string, path: string): Promise<Issue[]> {
	const issues: Issue[] = [];
	let page = '1';
	for (let n = 0; page && n < maxPages; n += 1) {
		const url = `${instance}/api/v4/projects/${encodeURIComponent(path)}/issues?state=all&per_page=100&page=${page}`;
		const response = await fetcher(url, { signal: AbortSignal.timeout(10_000) });
		if (!response.ok) throw new Error(`GitLab answered ${response.status}`);
		const body = (await response.json()) as GitLabIssue[];
		for (const issue of body) {
			issues.push({
				project: path,
				iid: issue.iid,
				title: issue.title,
				state: issue.state,
				labels: issue.labels ?? [],
				webUrl: issue.web_url,
				milestone: issue.milestone?.title ?? null
			});
		}
		page = response.headers.get('x-next-page') ?? '';
	}
	return issues;
}

/** Why a read failed, in a few words and without anything of the answer's content. */
export function reasonOf(error: unknown): string {
	if (error instanceof Error) {
		if (error.name === 'TimeoutError') return 'no answer in time';
		if (error instanceof SyntaxError) return 'the answer is no JSON';
		return error.message;
	}
	return 'unknown';
}

/**
 * A cache of the issues by project: a state younger than the interval is served as it
 * is; an older one is read again, and when that fails the old one is served as stale.
 */
export function createCache(
	read: (path: string) => Promise<Issue[]>,
	now: () => number = Date.now,
	ttl: number = interval,
	failed: (path: string, reason: string) => void = () => {}
) {
	const entries = new Map<string, Snapshot>();
	const running = new Map<string, Promise<Answer>>();

	async function refresh(path: string): Promise<Answer> {
		const old = entries.get(path);
		try {
			const snapshot = { issues: await read(path), readAt: now() };
			entries.set(path, snapshot);
			return { snapshot, stale: false };
		} catch (error) {
			failed(path, reasonOf(error));
			return { snapshot: old ?? null, stale: true };
		}
	}

	return function get(path: string): Promise<Answer> {
		const entry = entries.get(path);
		if (entry && now() - entry.readAt < ttl)
			return Promise.resolve({ snapshot: entry, stale: false });
		// One read at a time per project, however many visitors ask.
		let pending = running.get(path);
		if (!pending) {
			pending = refresh(path).finally(() => running.delete(path));
			running.set(path, pending);
		}
		return pending;
	};
}

/**
 * The issues of a scope: the merge of its projects, read a few at a time. The state is as old
 * as the oldest project in it; it is stale when any project could not be read fresh, and a
 * project that was never read is left out. No snapshot when none of them was ever read.
 */
export async function mergeScope(
	get: (path: string) => Promise<Answer>,
	paths: string[]
): Promise<Answer> {
	const answers = new Array<Answer>(paths.length);
	let next = 0;
	await Promise.all(
		Array.from({ length: Math.min(parallel, paths.length) }, async () => {
			while (next < paths.length) {
				const at = next++;
				answers[at] = await get(paths[at]);
			}
		})
	);
	const snapshots = answers.flatMap((answer) => (answer.snapshot ? [answer.snapshot] : []));
	const stale = answers.some((answer) => answer.stale);
	if (paths.length > 0 && snapshots.length === 0) return { snapshot: null, stale };
	return {
		snapshot: {
			issues: snapshots.flatMap((snapshot) => snapshot.issues),
			readAt: snapshots.length
				? Math.min(...snapshots.map((snapshot) => snapshot.readAt))
				: Date.now()
		},
		stale: stale || snapshots.length < paths.length
	};
}
