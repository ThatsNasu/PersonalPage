import { error } from '@sveltejs/kit';
import { resolvePath } from '$lib/projects';

export function load({ params }) {
	const segments = params.path ? params.path.split('/').filter(Boolean) : [];
	const chain = resolvePath(segments);
	if (!chain) error(404, 'Project not found');
	return { segments, node: chain.at(-1) ?? null };
}
