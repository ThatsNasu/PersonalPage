<script lang="ts">
	// The title and the description of a page, for the browser and for link previews (Open
	// Graph). Every page sets them here, once; app.html carries none, so a page has exactly one
	// title and a preview never falls back to the text that follows it in the head.
	const {
		title,
		description,
		type = 'website'
	}: { title: string; description: string; type?: string } = $props();
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta property="og:type" content={type} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
</svelte:head>
