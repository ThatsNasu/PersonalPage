import type { Reference } from '$lib/types';

export type ProjectNode = {
	slug: string;
	title: string;
	description: string;
	intent?: string;
	progress?: string;
	links?: Reference[];
	children?: ProjectNode[];
};

// Skeleton data: groups at the top level, subgroups/repos nested below.
// The URL mirrors the slug path, e.g. /projects/valerify/extractor/rust/serde.
export const projects: ProjectNode[] = [
	{
		slug: 'cloudia',
		title: 'cloudia',
		description: 'TODO',
		links: [{ title: 'GitLab', url: 'https://gitlab.thatsnasu.dev/cloudia' }]
	},
	{
		slug: 'airia',
		title: 'airia',
		description: 'TODO',
		links: [{ title: 'GitLab', url: 'https://gitlab.thatsnasu.dev/airia' }]
	},
	{
		slug: 'valerify',
		title: 'valerify',
		description: 'TODO',
		links: [{ title: 'GitLab', url: 'https://gitlab.thatsnasu.dev/valerify' }],
		children: [
			{
				slug: 'extractor',
				title: 'extractor',
				description: 'TODO',
				children: [
					{
						slug: 'rust',
						title: 'rust',
						description: 'TODO',
						children: [{ slug: 'serde', title: 'serde', description: 'TODO' }]
					}
				]
			}
		]
	},
	{
		slug: 'templates',
		title: 'templates',
		description: 'TODO',
		links: [{ title: 'GitLab', url: 'https://gitlab.thatsnasu.dev/templates' }]
	},
	{
		slug: 'personal',
		title: 'personal',
		description: 'TODO'
	}
];

/** Resolves a slug path to the chain of nodes from the top level down; null if any segment is unknown. */
export function resolvePath(segments: string[]): ProjectNode[] | null {
	const chain: ProjectNode[] = [];
	let level: ProjectNode[] | undefined = projects;
	for (const segment of segments) {
		const node: ProjectNode | undefined = level?.find((n) => n.slug === segment);
		if (!node) return null;
		chain.push(node);
		level = node.children;
	}
	return chain;
}
