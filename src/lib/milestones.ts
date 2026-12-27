// How far each milestone is, from the issues of a scope: a milestone is a version, and
// an issue counts as far along when it is done on `dev` or deployed.
import { statusOf, type IssueState } from './status';

export type MilestoneIssue = IssueState & { milestone: string | null };

export type Progress = {
	milestone: string;
	total: number;
	done: number;
	deployed: number;
};

const none = 'No milestone';

/** Compares versions by their numbers (`0.5.0` before `0.10.0`), others by name. */
function compare(a: string, b: string): number {
	if (a === none) return 1;
	if (b === none) return -1;
	return a.localeCompare(b, 'en', { numeric: true });
}

export function progressOf(issues: MilestoneIssue[]): Progress[] {
	const by = new Map<string, Progress>();
	for (const issue of issues) {
		const name = issue.milestone ?? none;
		const entry = by.get(name) ?? { milestone: name, total: 0, done: 0, deployed: 0 };
		const status = statusOf(issue).name;
		entry.total += 1;
		if (status === 'Done') entry.done += 1;
		if (status === 'Deployed') entry.deployed += 1;
		by.set(name, entry);
	}
	return [...by.values()].sort((a, b) => compare(a.milestone, b.milestone));
}
