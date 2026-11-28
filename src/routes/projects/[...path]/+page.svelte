<script lang="ts">
	const { data } = $props();
</script>

{#if data.node}
	<article class="flex flex-col gap-4">
		<h1>{data.node.title}</h1>
		<p>{data.node.description}</p>
		<section>
			<h2>Links</h2>
			<ul>
				<li><a href={data.node.webUrl} target="_blank" rel="noopener noreferrer">GitLab</a></li>
			</ul>
		</section>
		{#if data.node.children.length}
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
