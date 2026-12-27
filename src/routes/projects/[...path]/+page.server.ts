import { error } from '@sveltejs/kit';
import { projectsIn, resolvePath } from '$lib/projects';
import { cycle, issuesOf } from '$lib/server';
import { interval } from '$lib/server/issues';

export async function load({ params, parent }) {
	const { tree } = await parent();
	const segments = params.path ? params.path.split('/').filter(Boolean) : [];
	const chain = resolvePath(tree, segments);
	if (!chain) error(404, 'Project not found');
	const node = chain.at(-1) ?? null;
	// The issues of everything below the open scope; the whole tree on /projects.
	const paths = projectsIn(node ?? tree).map((project) => project.path);
	const { snapshot, stale } = await issuesOf(paths);
	return {
		segments,
		node,
		projectCount: paths.length,
		issues: snapshot?.issues ?? null,
		readAt: snapshot?.readAt ?? null,
		stale,
		interval,
		cycle: cycle()
	};
}
