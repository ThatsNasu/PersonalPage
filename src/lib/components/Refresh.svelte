<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { asset } from '$app/paths';
	import { clock, refresh, untilNext } from '$lib/refresh';

	const { readAt, interval, stale }: { readAt: number | null; interval: number; stale: boolean } =
		$props();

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
			const due = readAt === null || untilNext(readAt, now, interval, 0) === 0;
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

	const left = $derived(readAt === null ? 0 : untilNext(readAt, now, interval, retryAt));
</script>

<p class="text-sm text-neutral-500 dark:text-neutral-400">
	The state is refreshed every 5 minutes.
	{#if readAt !== null}
		Read at <time datetime={new Date(readAt).toISOString()}
			>{new Date(readAt).toLocaleTimeString()}</time
		>{stale || failedAt !== null ? ', the last state that could be read' : ''}. {#if failedAt !== null}The
			refresh at
			<time datetime={new Date(failedAt).toISOString()}
				>{new Date(failedAt).toLocaleTimeString()}</time
			>
			failed; it is tried again.
		{/if}{#if running}The state is being refreshed.{:else}Next refresh in
			<span class="tabular-nums">{clock(left)}</span>.{/if}
	{:else}
		The state cannot be loaded right now.
	{/if}
</p>
