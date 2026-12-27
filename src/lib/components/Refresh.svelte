<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { asset } from '$app/paths';
	import { clock, refresh } from '$lib/refresh';

	// The page asks its server for the state every `interval`, on a timer of its own; the server
	// answers from its cache, which its worker keeps fresh. `cycle` is the average time the worker
	// takes to read everything once, over its last full cycles: the next refresh of a state is
	// estimated that long after it was read. The estimate is shown only and triggers nothing.
	const {
		readAt,
		interval,
		cycle,
		stale
	}: {
		readAt: number | null;
		interval: number;
		cycle: { average: number; cycles: number } | null;
		stale: boolean;
	} = $props();

	let now = $state(Date.now());
	// When a refresh last failed in this browser; a refresh that works removes it.
	let failedAt = $state<number | null>(null);
	$effect(() => {
		// A newly read state is not stale any more.
		void readAt;
		failedAt = null;
	});

	$effect(() => {
		let askedAt = Date.now();
		let running = false;
		const timer = setInterval(() => {
			now = Date.now();
			if (running || now - askedAt < interval) return;
			askedAt = now;
			running = true;
			void refresh(
				() => fetch(asset('/favicon.png'), { cache: 'no-store' }),
				() => invalidateAll()
			).then((worked) => {
				running = false;
				failedAt = worked ? null : Date.now();
			});
		}, 1000);
		return () => clearInterval(timer);
	});

	const estimate = $derived(readAt !== null && cycle ? readAt + Math.round(cycle.average) : null);
	const left = $derived(estimate === null ? 0 : Math.max(0, estimate - now));
</script>

<p class="text-sm text-neutral-500 dark:text-neutral-400">
	{#if readAt !== null}
		Last refresh: <time datetime={new Date(readAt).toISOString()}
			>{new Date(readAt).toLocaleTimeString()}</time
		>{stale || failedAt !== null ? ', the last state that could be read' : ''}. {#if failedAt !== null}Asking
			for a newer state at
			<time datetime={new Date(failedAt).toISOString()}
				>{new Date(failedAt).toLocaleTimeString()}</time
			>
			failed; it is tried again.&#32;
		{/if}{#if estimate !== null && cycle}Next estimated refresh:
			<time datetime={new Date(estimate).toISOString()}
				>{new Date(estimate).toLocaleTimeString()}</time
			>
			({left > 0 ? 'in ' : ''}<span class="tabular-nums"
				>{left > 0 ? clock(left) : 'about now'}</span
			>), based on an average of
			{(cycle.average / 60_000).toFixed(1)} minutes for a full cycle over the last
			{cycle.cycles === 1 ? 'cycle' : `${cycle.cycles} cycles`}.{:else}There is no estimate of the
			next refresh yet: no full cycle is measured.{/if}
	{:else}
		The state cannot be loaded right now.
	{/if}
</p>
