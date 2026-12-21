// The status of an issue, as the grid shows it. The labels are group labels set by the
// maintainer and the implementing instance; the mapping of a label to a status and a color
// is configuration, not code, so the grid follows when the label system grows. Labels are
// not exclusive (scoped labels are not available): an issue with two status labels shows the
// one further down this list; a closed issue is deployed whatever its labels; an issue
// without a status label is new. The colors are the colors of the group labels dimmed: five
// of them by a quarter of their brightness; Blocked to Testing are set apart by hue as well,
// so that they differ at a glance where they stand next to each other. New and Deployed are
// the two grey statuses: the issues that carry no label and the issues that are closed.

export type Status = {
	/** The name of the status, as the grid and the legend show it. */
	name: string;
	/** The group label that sets it; none for a closed issue. */
	label: string | null;
	/** The color of the square. */
	color: string;
};

export const statuses: Status[] = [
	{ name: 'New', label: 'status: new', color: '#6D7279' },
	{ name: 'Requested', label: 'status: requested', color: '#805EBA' },
	{ name: 'Review required', label: 'status: review required', color: '#A4497A' },
	{ name: 'Blocked', label: 'status: blocked', color: '#9E233B' },
	{ name: 'Todo', label: 'status: todo', color: '#BF4D00' },
	{ name: 'In progress', label: 'status: in progress', color: '#B2A212' },
	{ name: 'Testing', label: 'status: testing', color: '#2F8B3C' },
	{ name: 'Done', label: 'status: done', color: '#336EBA' },
	{ name: 'Deployed', label: null, color: '#3A3F46' }
];

/** What a status needs of an issue. */
export type IssueState = { state: string; labels: string[] };

/** The status of an issue. */
export function statusOf(issue: IssueState, list: Status[] = statuses): Status {
	// The last status is the closed issue, the first the one without a label.
	if (issue.state === 'closed') return list[list.length - 1];
	let found: Status | undefined;
	for (const status of list) {
		if (status.label !== null && issue.labels.includes(status.label)) found = status;
	}
	return found ?? list[0];
}
