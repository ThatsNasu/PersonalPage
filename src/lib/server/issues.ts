// The issues of public projects, read from the public GitLab API without a token. The cache
// that keeps them is in cache.ts; when a read fails the last state is shown with its time.
// The browser of a visitor talks to the site only. A scope (a group, or everything) is the
// merge of the issues of the projects below it.
import { instance, request } from './gitlab';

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

/** How often the page asks its server for the state; the server answers from its cache. */
export const interval = 60 * 1000;
const maxPages = 50;

type GitLabIssue = {
	iid: number;
	title: string;
	state: string;
	labels?: string[];
	web_url: string;
	milestone?: { title?: string } | null;
};

/** Reads every issue of a project: open and closed, page by page. */
export async function readIssues(path: string): Promise<Issue[]> {
	const issues: Issue[] = [];
	let page = '1';
	for (let n = 0; page && n < maxPages; n += 1) {
		const url = `${instance}/api/v4/projects/${encodeURIComponent(path)}/issues?state=all&per_page=100&page=${page}`;
		const response = await request(url);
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
