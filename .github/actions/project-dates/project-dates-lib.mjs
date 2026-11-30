// Pure rules of the task tracking dates (Planned ETA, Dev start date, Adjusted ETA, Prod date).
// No network access here: project-dates.mjs reads the project, calls these functions and applies the result.

// The project fields this action reads or writes, by name.
export const FIELDS = {
  start: 'Dev start date',
  planned: 'Planned ETA',
  adjusted: 'Adjusted ETA',
  prod: 'Prod date',
  status: 'Status',
};

// The status a release moves tasks to. The project must offer it as an option.
export const DONE_STATUS = 'Done';
const READY_TO_DEPLOY = 'ready to deploy';
// Statuses pr-issue-automation.yml never modifies (lowercase). The workflow reads this list from here.
export const FROZEN_STATUSES = ['done', 'cancelled', 'archived'];

export const ALERTS = {
  plannedEtaMissing: 'planned_eta_missing', // development started on tasks without a Planned ETA
  fieldNotFound: 'project_field_not_found', // a project field this action needs was renamed or removed
  statusNotFound: 'status_not_found', // the Done status is not an option of the project any more
  updateFailed: 'update_failed', // the GitHub API refused to read or write a task
  previousTagMissing: 'previous_tag_missing', // a release without a previous release tag: no Prod date written
  scriptFailed: 'script_failed', // the script itself crashed
};
export const ALERT_TYPES = Object.values(ALERTS);

/**
 * Issue numbers a pull request refers to, ignoring everything under its "Release notes" heading: the section
 * ends at the next heading of the same level or a higher one, so its own subsections stay excluded.
 */
export function extractIssueNumbers({ title = '', body = '' }) {
  let releaseNotesLevel = 0; // 0 outside the section, else the level (number of #) of its heading
  const kept = [];
  for (const line of (body || '').split('\n')) {
    const heading = line.match(/^(#{1,6})\s+(.*)/);
    if (heading) {
      const level = heading[1].length;
      if (/^release\s*notes?\b/i.test(heading[2])) releaseNotesLevel = level;
      else if (releaseNotesLevel && level <= releaseNotesLevel) releaseNotesLevel = 0;
    }
    if (!releaseNotesLevel) kept.push(line);
  }

  const numbers = new Set();
  for (const text of [kept.join('\n'), title || '']) {
    for (const match of text.matchAll(/#(\d+)/g)) numbers.add(match[1]);
  }
  return [...numbers];
}

/** The UTC day (YYYY-MM-DD) of an ISO timestamp, or of now when there is none. */
export function dayOf(timestamp) {
  const date = timestamp ? new Date(timestamp) : new Date();
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid event date "${timestamp}"`);
  return date.toISOString().slice(0, 10);
}

/**
 * What to write on a project item for an event.
 *
 * - start: Dev start date, only when still empty. When this run just started the task and Planned ETA is empty,
 *   it also reports `planned_eta_missing`, once per task since the start date is never written twice.
 * - merge: Adjusted ETA, overwritten, so the latest merge wins.
 * - release: Prod date (only when empty) and the Done status, only for a task waiting in "Ready to Deploy".
 *
 * `item` is `{ status, dates }`, `dates` being the date field values by field name.
 */
export function planUpdate(event, item, day) {
  const status = (item.status || '').toLowerCase();
  const dates = item.dates || {};
  const plan = { set: [], status: null, warnings: [], skipped: null };

  if (FROZEN_STATUSES.includes(status)) {
    plan.skipped = `status is "${item.status}"`;
    return plan;
  }

  if (event === 'start') {
    if (dates[FIELDS.start]) {
      plan.skipped = `${FIELDS.start} is already ${dates[FIELDS.start]}`;
      return plan;
    }
    plan.set.push({ field: FIELDS.start, date: day });
    if (!dates[FIELDS.planned]) plan.warnings.push(ALERTS.plannedEtaMissing);
  } else if (event === 'merge') {
    plan.set.push({ field: FIELDS.adjusted, date: day });
  } else if (event === 'release') {
    if (status !== READY_TO_DEPLOY) {
      plan.skipped = `status is "${item.status || 'empty'}", not "Ready to Deploy"`;
      return plan;
    }
    if (!dates[FIELDS.prod]) plan.set.push({ field: FIELDS.prod, date: day });
    plan.status = DONE_STATUS;
  } else {
    throw new Error(`Unknown event "${event}"`);
  }
  return plan;
}

/**
 * The project fields an event needs, checked before anything is written: a renamed or removed field must stop the run
 * instead of leaving a task half updated. `start` also reads Planned ETA, to know whether to alert.
 */
export function requiredFields(event) {
  if (event === 'start') return [FIELDS.start, FIELDS.planned];
  if (event === 'merge') return [FIELDS.adjusted];
  if (event === 'release') return [FIELDS.prod, FIELDS.status];
  throw new Error(`Unknown event "${event}"`);
}

/**
 * Body posted to the n8n webhook for one alert. n8n owns what happens next (Teams, routing, formatting), so the body
 * carries everything it may need: what happened, on which tasks, and where to look. `message` is ready to display.
 */
export function buildAlert({ type, message, issues = [], event, repository, runUrl, pullRequest = null, release = null, now = new Date() }) {
  if (!ALERT_TYPES.includes(type)) throw new Error(`Unknown alert type "${type}"`);
  return {
    source: 'xtm-hub/project-dates',
    type,
    severity: 'warning',
    event,
    repository,
    occurred_at: now.toISOString(),
    run_url: runUrl || null,
    pull_request: pullRequest,
    release,
    // Always the same shape, whatever the alert: title and url are null when the task was not read.
    issues: issues.map((issue) => ({ number: String(issue.number), title: issue.title ?? null, url: issue.url ?? null })),
    message,
  };
}
