import { projectTree } from '$lib/server';

export async function load() {
	return { tree: await projectTree() };
}
