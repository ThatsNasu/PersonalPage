import { createCache, interval, mergeScope, readIssues } from './issues';
import { instance } from './gitlab';

const issuesOfProject = createCache(
	(path) => readIssues(fetch, instance, path),
	Date.now,
	interval,
	// A read that fails is the one fault the page hides: it shows the last state instead.
	(path, reason) =>
		console.error(
			`${new Date().toISOString()} warning the issues of ${path} could not be read: ${reason}`
		)
);

/** The issues of every project in a scope, merged. */
export const issuesOf = (paths: string[]) => mergeScope(issuesOfProject, paths);
