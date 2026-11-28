export type ProjectNode = {
	slug: string;
	title: string;
	kind: 'group' | 'project';
	description: string;
	webUrl: string;
	children: ProjectNode[];
};

/** Resolves a slug path to the chain of nodes from the top level down; null if any segment is unknown. */
export function resolvePath(tree: ProjectNode[], segments: string[]): ProjectNode[] | null {
	const chain: ProjectNode[] = [];
	let level = tree;
	for (const segment of segments) {
		const node = level.find((n) => n.slug === segment);
		if (!node) return null;
		chain.push(node);
		level = node.children;
	}
	return chain;
}
