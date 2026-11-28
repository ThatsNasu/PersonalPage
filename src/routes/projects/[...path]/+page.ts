import { error } from '@sveltejs/kit';
import { resolvePath } from '$lib/projects';

export async function load({ params, parent }) {
	const { tree } = await parent();
	const segments = params.path ? params.path.split('/').filter(Boolean) : [];
	const chain = resolvePath(tree, segments);
	if (!chain) error(404, 'Project not found');
	return { segments, node: chain.at(-1) ?? null };
}
