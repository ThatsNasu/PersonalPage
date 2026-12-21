// The note of the refresh and its timer.

/** The milliseconds until the state is read again, from when it was read. */
export function remaining(readAt: number, now: number, interval: number): number {
	return Math.min(interval, Math.max(0, readAt + interval - now));
}

/**
 * The milliseconds until the next refresh is tried: the time of the state, and after a
 * refresh that was tried and left the page with the state it had, the pause before the next
 * try, so the timer does not stand at `0:00`.
 */
export function untilNext(readAt: number, now: number, interval: number, retryAt: number): number {
	const left = remaining(readAt, now, interval);
	return left === 0 ? Math.max(0, retryAt - now) : left;
}

/** The most a request of the refresh waits for an answer. */
export const requestLimit = 15_000;

/** The promise, or a rejection when it is not settled within the limit. */
function within<T>(promise: Promise<T>, limit: number): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error('no answer in time')), limit);
		promise.then(
			(value) => {
				clearTimeout(timer);
				resolve(value);
			},
			(error: unknown) => {
				clearTimeout(timer);
				reject(error instanceof Error ? error : new Error(String(error)));
			}
		);
	});
}

/** `m:ss` of a number of milliseconds, rounded up to the second. */
export function clock(milliseconds: number): string {
	const seconds = Math.ceil(milliseconds / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Reads the state again in the browser, and says whether that worked.
 * The page asks first for something small and static: a deployment that is replacing its pod
 * answers 503 for a moment, and a data request that fails that way replaces the whole page
 * with the error page, though the page had a state to show. Only when the small request is
 * answered does the data get read again; on any failure the state on the page stays. A request
 * that is not answered within the limit counts as failed: a connection that died without being
 * closed leaves it pending for good.
 */
export async function refresh(
	check: () => Promise<Response>,
	invalidate: () => Promise<void>,
	limit: number = requestLimit
): Promise<boolean> {
	try {
		if (!(await within(check(), limit)).ok) return false;
		await within(invalidate(), limit);
		return true;
	} catch {
		return false;
	}
}
