<script lang="ts">
	const { data } = $props();
</script>

{#if data.node}
	<article class="flex flex-col gap-4">
		<h1>{data.node.title}</h1>
		<p>{data.node.description}</p>
		{#if data.node.intent}
			<section>
				<h2>Intent</h2>
				<p>{data.node.intent}</p>
			</section>
		{/if}
		{#if data.node.progress}
			<section>
				<h2>Progress</h2>
				<p>{data.node.progress}</p>
			</section>
		{/if}
		{#if data.node.links?.length}
			<section>
				<h2>Links</h2>
				<ul>
					{#each data.node.links as link (link.url)}
						<li><a href={link.url} target="_blank" rel="noopener noreferrer">{link.title}</a></li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if data.node.children?.length}
			<section>
				<h2>Contains</h2>
				<ul>
					{#each data.node.children as child (child.slug)}
						<li>
							<a href="/projects/{[...data.segments, child.slug].join('/')}">{child.title}</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</article>
{:else}
	<article class="flex flex-col gap-4">
		<h1>Projects</h1>
		<p>Pick a project on the left.</p>
	</article>
{/if}
