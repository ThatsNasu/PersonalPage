<script lang="ts">
	import { columnsFor, gap } from '$lib/grid';
	import { statusOf, statuses } from '$lib/status';

	type Issue = {
		project: string;
		iid: number;
		title: string;
		state: string;
		labels: string[];
		webUrl: string;
	};
	type Section = { title: string; issues: Issue[] };
	// `named` puts the project in front of the number, for a scope of more than one project.
	// `sections` splits the grid, each part under a separator with its title; without it the
	// issues are one grid.
	const {
		issues,
		sections,
		named = false
	}: { issues: Issue[]; sections?: Section[]; named?: boolean } = $props();
	const nameOf = (issue: Issue) => `${named ? issue.project : ''}#${issue.iid} ${issue.title}`;

	// What the hovered or focused square says: the title is shown in a line below the grid.
	let caption = $state('');
	// The width beside the legend decides the columns.
	let width = $state(0);
	const perRow = $derived(columnsFor(width));

	// The legend counts what the grid shows: the same issues, the same mapping to a status.
	// The statuses the legend has switched on; none switched on shows every issue.
	let selected = $state<string[]>([]);
	const isShown = (issue: Issue) =>
		selected.length === 0 || selected.includes(statusOf(issue).name);
	const parts = $derived(
		(sections ?? [{ title: '', issues }]).map((section) => ({
			title: section.title,
			issues: section.issues.filter(isShown)
		}))
	);
	const shownCount = $derived(parts.reduce((sum, part) => sum + part.issues.length, 0));
	function toggle(name: string) {
		selected = selected.includes(name)
			? selected.filter((other) => other !== name)
			: [...selected, name];
	}

	const counts = $derived(
		statuses.map((status) => issues.filter((issue) => statusOf(issue) === status).length)
	);
</script>

<!-- The grid takes the width that the legend leaves, in steps of five columns; the legend keeps
     its own width at the right edge. -->
<div class="flex flex-wrap items-start gap-x-16 gap-y-4">
	<div class="min-w-80 flex-1" bind:clientWidth={width}>
		{#if issues.length === 0}
			<p class="text-neutral-500 dark:text-neutral-400">No issues here yet.</p>
		{:else}
			{#each parts as part, index (index)}
				{#if part.issues.length > 0}
					{#if part.title}
						<p
							class="m-0 mb-2 border-t border-neutral-300 pt-2 text-sm text-neutral-500 dark:border-neutral-700 dark:text-neutral-400"
							class:mt-4={index > 0}
						>
							{part.title}
						</p>
					{/if}
					<ul
						class="m-0 grid list-none p-0"
						style="display: grid; gap: {gap}px; grid-template-columns: repeat({perRow}, minmax(0, 1fr))"
						aria-label={part.title ? `Issues of ${part.title}` : 'Issues'}
					>
						{#each part.issues as issue (issue.webUrl)}
							{@const status = statusOf(issue)}
							<li class="m-0 aspect-square p-0">
								<a
									href={issue.webUrl}
									target="_blank"
									rel="external noopener noreferrer"
									class="block size-full rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100"
									style="background-color: {status.color}"
									title="{nameOf(issue)} ({status.name})"
									aria-label="{nameOf(issue)}, {status.name}"
									onpointerenter={() => (caption = `${nameOf(issue)} (${status.name})`)}
									onfocus={() => (caption = `${nameOf(issue)} (${status.name})`)}
									onpointerleave={() => (caption = '')}
									onblur={() => (caption = '')}
								></a>
							</li>
						{/each}
					</ul>
				{/if}
			{/each}
			{#if shownCount === 0}
				<p class="text-neutral-500 dark:text-neutral-400">
					No issue has a status that is switched on.
				</p>
			{/if}
			<p class="mt-2 min-h-6 text-sm" aria-live="polite">{caption}</p>
		{/if}
	</div>
	<!-- The legend sticks below the fixed header of the site (its height comes from the layout)
	     while the grid is scrolled past it, and stays in place when scrolled up. -->
	<ul
		class="sticky m-0 flex shrink-0 list-none flex-col gap-1 p-0 pr-4 text-sm text-neutral-500 dark:text-neutral-400"
		style="top: calc(var(--header-height, 0px) + 1rem)"
		aria-label="Legend"
	>
		{#each statuses as status, index (status.name)}
			<li class="m-0 p-0">
				<button
					type="button"
					class="flex w-full cursor-pointer items-center gap-1 rounded-sm border border-transparent px-1 text-left hover:text-neutral-900 dark:hover:text-neutral-100"
					class:border-neutral-500={selected.includes(status.name)}
					class:text-neutral-900={selected.includes(status.name)}
					class:opacity-50={selected.length > 0 && !selected.includes(status.name)}
					aria-pressed={selected.includes(status.name)}
					onclick={() => toggle(status.name)}
				>
					<span class="inline-block size-3 rounded-sm" style="background-color: {status.color}"
					></span>
					{status.name} ({counts[index]})
				</button>
			</li>
		{/each}
	</ul>
</div>
