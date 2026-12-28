<script lang="ts">
	import Meta from '$lib/components/Meta.svelte';
	import { statusOf } from '$lib/status';
	import { progressOf } from '$lib/milestones';
	import { projectsIn } from '$lib/projects';
	import IssueGrid from '$lib/components/IssueGrid.svelte';
	import Refresh from '$lib/components/Refresh.svelte';

	const { data } = $props();

	// Milestones belong to a project, so only a project's own page shows them.
	const progress = $derived(
		data.issues && data.node?.kind === 'project' ? progressOf(data.issues) : []
	);
	const counts = $derived(
		data.issues
			? data.issues.reduce<Record<string, number>>((all, issue) => {
					const name = statusOf(issue).name;
					all[name] = (all[name] ?? 0) + 1;
					return all;
				}, {})
			: {}
	);
	const scope = $derived(data.node ? data.node.title : 'all projects');
	// The grid is split by the children of the scope: the namespaces on /projects, the groups
	// and projects of a group. A project has no children and gets one grid.
	const sections = $derived.by(() => {
		const issues = data.issues;
		if (!issues) return [];
		const children = data.node ? data.node.children : data.tree;
		if (children.length === 0) return [{ title: '', issues }];
		return children
			.map((child) => {
				const paths = new Set(projectsIn(child).map((project) => project.path));
				return { title: child.title, issues: issues.filter((issue) => paths.has(issue.project)) };
			})
			.filter((section) => section.issues.length > 0);
	});
</script>

<Meta
	title="{data.node?.title ?? 'Projects'} · thatsnasu"
	description={data.node
		? data.node.description || `The state of the work in ${data.node.title}.`
		: 'All my public projects and the state of the work in them.'}
/>

<!-- The text keeps a readable width; the grid of the issues takes the whole width. -->
<article
	class="prose prose-neutral dark:prose-invert max-w-none [&>h1]:max-w-[1200px] [&>h2]:max-w-[1200px] [&>p]:max-w-[1200px] [&>table]:max-w-[1200px] [&>ul]:max-w-[1200px]"
>
	{#if data.node}
		<h1>{data.node.title}</h1>
		<p>{data.node.description}</p>
		<p class="text-sm text-neutral-500 dark:text-neutral-400">
			<a href={data.node.webUrl} target="_blank" rel="noopener noreferrer">View on GitLab</a>
		</p>
		{#if data.node.children.length}
			<h2>Contains</h2>
			<ul>
				{#each data.node.children as child (child.slug)}
					<li>
						<a href="/projects/{[...data.segments, child.slug].join('/')}">{child.title}</a>
						(<a href={child.webUrl} target="_blank" rel="noopener noreferrer">GitLab</a>)
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
		<h1>Projects</h1>
		<p>All my public projects. Pick a scope on the left to narrow it down.</p>
	{/if}

	<h2>State of the work</h2>
	{#if data.issues}
		<p>
			{data.issues.length} issues in {data.projectCount}
			{data.projectCount === 1 ? 'project' : 'projects'} of {scope}:
			{#each Object.entries(counts) as [name, count], index (name)}{index > 0 ? ', ' : ''}{count}
				{name.toLowerCase()}{/each}.
		</p>
		{#if progress.length > 0}
			<table>
				<thead><tr><th>Milestone</th><th>Issues</th><th>Done or deployed</th></tr></thead>
				<tbody>
					{#each progress as milestone (milestone.milestone)}
						<tr>
							<td>{milestone.milestone}</td>
							<td>{milestone.total}</td>
							<td>
								<progress
									class="align-middle"
									max={milestone.total}
									value={milestone.done + milestone.deployed}
									aria-label="Done or deployed in {milestone.milestone}"
								></progress>
								{milestone.done + milestone.deployed} of {milestone.total}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
		<h2>The issues</h2>
		<p>
			One square for each issue in {scope}, colored by its status. Each square is a link to the
			issue; its title is shown when you hover or focus it. The legend names the colors.
		</p>
		<IssueGrid issues={data.issues} {sections} named={data.projectCount > 1} />
	{/if}
	<Refresh readAt={data.readAt} interval={data.interval} cycle={data.cycle} stale={data.stale} />
</article>
