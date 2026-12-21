// The columns of the issue grid.

/** The side of a square the grid aims at, in pixels; the squares fill the width, so they differ from it a little. */
export const targetSquare = 24;
/** The gap between squares, in pixels. */
export const gap = 4;
/** The fewest columns, also on a phone in portrait. */
export const minColumns = 25;
/** The columns grow in steps of this many. */
export const step = 5;

/**
 * The number of columns for a width in pixels: as many squares of about the target side as
 * fit, rounded down to a step of 5, and at least 25. The squares get smaller, not the grid
 * wider: a wide screen has more columns, never bigger squares.
 */
export function columnsFor(width: number): number {
	const fit = Math.floor((width + gap) / (targetSquare + gap));
	return Math.max(minColumns, Math.floor(fit / step) * step);
}
