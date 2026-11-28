<script lang="ts">
	import { page } from '$app/state';
	import { projects, type ProjectNode } from '$lib/projects';

	const { children } = $props();

	// Path segments below /projects, e.g. ['valerify', 'extractor'].
	const active = $derived(page.url.pathname.split('/').filter(Boolean).slice(1));

	// Each open level gets a lighter background than its parent (static strings for Tailwind).
	const levelBg = [
		'bg-neutral-200 dark:bg-neutral-900',
		'bg-neutral-100 dark:bg-neutral-800',
		'bg-neutral-50 dark:bg-neutral-700',
		'bg-white dark:bg-neutral-600'
	];
</script>

{#snippet tree(nodes: ProjectNode[], parent: string[], depth: number)}
	<ul
		class="divide-y divide-neutral-300 dark:divide-neutral-950 {levelBg[
			Math.min(depth, levelBg.length - 1)
		]} {depth > 0 ? 'border-t border-neutral-300 dark:border-neutral-950' : ''}"
	>
		{#each nodes as node (node.slug)}
			{@const path = [...parent, node.slug]}
			{@const onPath = active[depth] === node.slug}
			<li>
				<a
					href="/projects/{path.join('/')}"
					class="block px-4 py-2 {onPath && active.length === path.length ? 'font-bold' : ''}"
				>
					{node.title}
				</a>
				{#if onPath && node.children?.length}
					{@render tree(node.children, path, depth + 1)}
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<section class="flex min-h-screen">
	<nav class="w-56 shrink-0 bg-neutral-200 dark:bg-neutral-900">
		{@render tree(projects, [], 0)}
	</nav>
	<div class="max-w-[1200px] min-w-0 flex-1 p-8">
		{@render children()}
	</div>
</section>
