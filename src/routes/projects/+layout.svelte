<script lang="ts">
	import { page } from '$app/state';
	import type { ProjectNode } from '$lib/projects';
	import { ChevronRight, ChevronDown, Cube } from 'radix-icons-svelte';

	const { data, children } = $props();

	// Path segments below /projects, e.g. ['valerify', 'extractor'].
	const active = $derived(page.url.pathname.split('/').filter(Boolean).slice(1));

	// Clicking the selected entry again closes its submenu; navigating elsewhere opens it again.
	let collapsed = $state<string | null>(null);
	$effect(() => {
		void page.url.pathname;
		collapsed = null;
	});

	function toggle(event: { preventDefault(): void }, key: string, selected: boolean) {
		if (!selected) return;
		event.preventDefault();
		collapsed = collapsed === key ? null : key;
	}

	// Each open level gets a lighter background than its parent (static strings for Tailwind).
	const levelBg = [
		'bg-neutral-300 dark:bg-neutral-950',
		'bg-neutral-100 dark:bg-neutral-800',
		'bg-neutral-50 dark:bg-neutral-700',
		'bg-white dark:bg-neutral-600'
	];
</script>

{#snippet tree(nodes: ProjectNode[], parent: string[], depth: number)}
	<ul
		class="divide-y divide-neutral-400 dark:divide-neutral-950 {levelBg[
			Math.min(depth, levelBg.length - 1)
		]} {depth > 0 ? 'border-t border-neutral-400 dark:border-neutral-950' : ''}"
	>
		{#each nodes as node (node.slug)}
			{@const path = [...parent, node.slug]}
			{@const onPath = active[depth] === node.slug}
			{@const key = path.join('/')}
			{@const selected = onPath && active.length === path.length}
			{@const open = onPath && collapsed !== key && node.children.length > 0}
			<li>
				<a
					href="/projects/{key}"
					class="flex items-center gap-2 px-4 py-2 {selected ? 'font-bold' : ''}"
					onclick={(e) => toggle(e, key, selected)}
				>
					{#if node.kind === 'group'}
						{#if open}<ChevronDown class="shrink-0" />{:else}<ChevronRight class="shrink-0" />{/if}
					{:else}
						<Cube class="shrink-0 opacity-60" />
					{/if}
					<span class="min-w-0 truncate">{node.title}</span>
				</a>
				{#if open}
					{@render tree(node.children, path, depth + 1)}
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<section class="flex min-h-screen">
	<nav class="w-56 shrink-0 bg-neutral-300 dark:bg-neutral-950">
		{@render tree(data.tree, [], 0)}
	</nav>
	<div class="max-w-[1200px] min-w-0 flex-1 p-8">
		{@render children()}
	</div>
</section>
