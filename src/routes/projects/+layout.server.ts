import { projectTree } from '$lib/server/gitlab';

export async function load({ fetch }) {
	return { tree: await projectTree(fetch) };
}
