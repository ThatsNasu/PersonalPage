import { building } from '$app/environment';
import { start } from '$lib/server/cache';

// The cold start: the first fill of the cache of the projects page begins with the server,
// and the worker that keeps it fresh after it. Requests do not wait for this hook.
export function init() {
	if (!building) void start();
}
