export type ProjectNode = {
	slug: string;
	/** The full path on the instance, `valerify/extractor/rust/serde`. */
	path: string;
	title: string;
	kind: 'group' | 'project';
	description: string;
	webUrl: string;
	/** Whether the issues of a project can be read (always false for a group). */
	issues: boolean;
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

/** The projects whose issues belong to a scope: the node itself or everything below it; the whole tree for no node. */
export function projectsIn(scope: ProjectNode | ProjectNode[]): ProjectNode[] {
	const nodes = Array.isArray(scope) ? scope : [scope];
	return nodes.flatMap((node) =>
		node.kind === 'project' ? (node.issues ? [node] : []) : projectsIn(node.children)
	);
}
