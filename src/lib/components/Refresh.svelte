<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { asset } from '$app/paths';
	import { clock, refresh, untilNext } from '$lib/refresh';

	// `cycle` is the average time the server takes to read everything once, over its last full
	// cycles; the next refresh of a state is expected that long after it was read. Before the
	// first cycle is measured, the browser asks again after `interval`.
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
	const every = $derived(cycle ? Math.round(cycle.average) : interval);

	let now = $state(Date.now());
	// A state that cannot be refreshed (the API is down) is asked for again after a pause, not every second.
	let retryAt = $state(0);
	// When a refresh last failed in this browser; a refresh that works removes it.
	let failedAt = $state<number | null>(null);
	// Whether a refresh is under way, which the note says.
	let running = $state(false);
	$effect(() => {
		// A newly read state is not stale any more.
		void readAt;
		failedAt = null;
	});

	$effect(() => {
		const timer = setInterval(() => {
			now = Date.now();
			const due = readAt === null || untilNext(readAt, now, every, 0) === 0;
			if (due && now >= retryAt && !running) {
				retryAt = now + 30_000;
				running = true;
				void refresh(
					() => fetch(asset('favicon.png'), { cache: 'no-store' }),
					() => invalidateAll()
				).then((worked) => {
					running = false;
					if (!worked) failedAt = Date.now();
				});
			}
		}, 1000);
		return () => clearInterval(timer);
	});

	const left = $derived(readAt === null ? 0 : untilNext(readAt, now, every, retryAt));
</script>

<p class="text-sm text-neutral-500 dark:text-neutral-400">
	{#if readAt !== null}
		Last refresh: <time datetime={new Date(readAt).toISOString()}
			>{new Date(readAt).toLocaleTimeString()}</time
		>{stale || failedAt !== null ? ', the last state that could be read' : ''}. {#if failedAt !== null}The
			refresh at
			<time datetime={new Date(failedAt).toISOString()}
				>{new Date(failedAt).toLocaleTimeString()}</time
			>
			failed; it is tried again.
		{/if}{#if running}The state is being refreshed.{:else if cycle}Next estimated refresh:
			<time datetime={new Date(readAt + every).toISOString()}
				>{new Date(readAt + every).toLocaleTimeString()}</time
			>
			(in <span class="tabular-nums">{clock(left)}</span>), based on an average of
			{(cycle.average / 60_000).toFixed(1)} minutes for a full cycle over the last
			{cycle.cycles === 1 ? 'cycle' : `${cycle.cycles} cycles`}.{:else}Next check in
			<span class="tabular-nums">{clock(left)}</span>; the time of a full cycle is not measured yet.{/if}
	{:else}
		The state cannot be loaded right now.
	{/if}
</p>
