// Pure rules of the task tracking on the project: the dates CI writes (Dev start date, Adjusted ETA, Prod date) and
// the Status a pull request moves a task to. No network access here: project-dates.mjs reads the project and the pull
// request, calls these functions and applies the result.

// The project fields this action reads or writes, by name.
export const FIELDS = {
  start: 'Dev start date',
  adjusted: 'Adjusted ETA',
  prod: 'Prod date',
  status: 'Status',
};

// The Status options this action moves tasks to.
export const STATUS = {
  development: 'Development',
  codeReview: 'Code review',
  readyToMerge: 'Ready to Merge',
  readyToDeploy: 'Ready to Deploy',
  done: 'Done',
};

// Statuses a task is never moved out of. A task already Ready to Merge is not moved to it again either.
const FROZEN_STATUSES = ['done', 'cancelled', 'archived'];
// Statuses of the validation: a person tests the feature environment, then the task is Ready to Merge. A pull request
// event (edited, converted to draft...) must not take a task back to Development or Code review from there.
const VALIDATION_STATUSES = ['product testing', STATUS.readyToMerge.toLowerCase()];

export const EVENTS = ['start', 'merge', 'release', 'ready'];

export const ALERTS = {
  fieldNotFound: 'project_field_not_found', // a project field this action needs was renamed or removed
  statusNotFound: 'status_not_found', // the Done status is not an option of the project any more
  updateFailed: 'update_failed', // the GitHub API refused to read or write a task
  previousTagMissing: 'previous_tag_missing', // a release without a previous release tag: no Prod date written
  scriptFailed: 'script_failed', // the script itself crashed
};
export const ALERT_TYPES = Object.values(ALERTS);

// The other repository of the project. A pull request of xtm-hub refers to its issues with XTM-Hub/xtm-hub-private#12,
// xtm-hub-private#12, the private#12 shorthand or the issue URL. A bare #12 is always an issue of xtm-hub.
export const PRIVATE_REPOSITORY = 'xtm-hub-private';

// References to an issue of xtm-hub: #12 when no name comes before it (private#12 or other/repo#12 are not), the full
// form XTM-Hub/xtm-hub#12 and the issue URL.
const LOCAL_REFERENCES = [/(?<![\w/&-])#(\d+)/g, /(?<![\w-])(?:XTM-Hub\/)?xtm-hub#(\d+)/gi, /github\.com\/XTM-Hub\/xtm-hub\/issues\/(\d+)/gi];
// References to an issue of xtm-hub-private: "private#" also matches xtm-hub-private# and XTM-Hub/xtm-hub-private#.
const PRIVATE_REFERENCES = [/\bprivate#(\d+)/gi, /github\.com\/XTM-Hub\/xtm-hub-private\/issues\/(\d+)/gi];

/** An issue reference as the action passes it around: "12" for xtm-hub, "xtm-hub-private#12" for the private repository. */
export function formatIssueRef(repository, number) {
  return repository ? `${repository}#${number}` : String(number);
}

/** The repository (null: the repository running the action) and the number of an issue reference. */
export function parseIssueRef(ref) {
  const match = String(ref).trim().match(/^(?:([\w.-]+)#)?(\d+)$/);
  if (!match) throw new Error(`Invalid issue reference "${ref}"`);
  return { repository: match[1] || null, number: parseInt(match[2], 10) };
}

/** Whether an issue reference (see formatIssueRef) is an issue of xtm-hub-private. */
export function isPrivateRef(ref) {
  return parseIssueRef(ref).repository === PRIVATE_REPOSITORY;
}

// Roles (role_name of the collaborator permission API) of a pull request author who can write to xtm-hub. Only they
// can make CI touch an issue of xtm-hub-private: a pull request from anyone else keeps its xtm-hub references only.
const WRITE_ROLES = ['admin', 'maintain', 'write'];

/** Whether a repository role lets its holder write to the repository. */
export function canWrite(roleName) {
  return WRITE_ROLES.includes(String(roleName ?? '').toLowerCase());
}

/** The issue reference (see formatIssueRef) a pull request title ends with, "(#12)" or "(private#12)", or null. */
export function titleIssueRef(title) {
  const match = String(title ?? '').match(/\((private)?#(\d+)\)$/);
  return match ? formatIssueRef(match[1] ? PRIVATE_REPOSITORY : null, match[2]) : null;
}

/**
 * Why the issue a pull request title names cannot be the one the pull request works on, or null when it can. `issue`
 * is the REST issue (null when it does not exist): a closed issue is usually a forgotten "private" prefix, or a typo.
 */
export function titleIssueProblem(ref, issue) {
  const { repository, number } = parseIssueRef(ref);
  const label = `${repository || 'xtm-hub'}#${number}`;
  const otherForm = repository
    ? `, or write (#${number}) if you meant an issue of xtm-hub`
    : `, or write (private#${number}) if you meant XTM-Hub/${PRIVATE_REPOSITORY}#${number}`;
  if (!issue) return `The title names ${label}, which does not exist${otherForm}.`;
  if (issue.pull_request) return `The title names ${label}, which is a pull request, not an issue.`;
  if (issue.state === 'closed') {
    return `The title names ${label}, which is closed: reopen it if this pull request still works on it${otherForm}. Then run this check again.`;
  }
  return null;
}

/**
 * Issue references a pull request makes (see formatIssueRef), ignoring everything under its "Release notes" heading:
 * the section ends at the next heading of the same level or a higher one, so its own subsections stay excluded.
 */
export function extractIssueRefs({ title = '', body = '' }) {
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

  const refs = new Set();
  for (const text of [kept.join('\n'), title || '']) {
    for (const pattern of LOCAL_REFERENCES) {
      for (const match of text.matchAll(pattern)) refs.add(formatIssueRef(null, match[1]));
    }
    for (const pattern of PRIVATE_REFERENCES) {
      for (const match of text.matchAll(pattern)) refs.add(formatIssueRef(PRIVATE_REPOSITORY, match[1]));
    }
  }
  return [...refs];
}

/** The UTC day (YYYY-MM-DD) of an ISO timestamp, or of now when there is none. */
export function dayOf(timestamp) {
  const date = timestamp ? new Date(timestamp) : new Date();
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid event date "${timestamp}"`);
  return date.toISOString().slice(0, 10);
}

/** The Status an event moves a task to. `draft` tells a draft pull request (Development) from one in review. */
export function targetStatus(event, { draft = false } = {}) {
  if (event === 'start') return draft ? STATUS.development : STATUS.codeReview;
  if (event === 'merge') return STATUS.readyToDeploy;
  if (event === 'release') return STATUS.done;
  if (event === 'ready') return STATUS.readyToMerge;
  throw new Error(`Unknown event "${event}"`);
}

/**
 * What to write on a project item for an event: dates in `set`, a status in `status`.
 *
 * - start (a pull request that is not closed): Status Development for a draft, Code review otherwise, except for a task
 *   in Product Testing or Ready to Merge, which keeps its status. Dev start date when still empty.
 * - merge: Adjusted ETA, overwritten, so the latest merge wins. Status Ready to Deploy.
 * - release: Prod date (only when empty) and Status Done, only for a task waiting in "Ready to Deploy".
 * - ready (approved, checks passed): Status Ready to Merge.
 *
 * Done, Cancelled and Archived tasks are never modified. `item` is `{ status, dates }`, `dates` being the date field
 * values by field name.
 */
export function planUpdate(event, item, day, { draft = false } = {}) {
  const status = (item.status || '').toLowerCase();
  const dates = item.dates || {};
  const plan = { set: [], status: null, skipped: null };
  const target = targetStatus(event, { draft });

  const frozen = event === 'ready' ? [...FROZEN_STATUSES, STATUS.readyToMerge.toLowerCase()] : FROZEN_STATUSES;
  if (frozen.includes(status)) {
    plan.skipped = `status is "${item.status}"`;
    return plan;
  }

  if (event === 'start') {
    if (!dates[FIELDS.start]) plan.set.push({ field: FIELDS.start, date: day });
  } else if (event === 'merge') {
    plan.set.push({ field: FIELDS.adjusted, date: day });
  } else if (event === 'release') {
    if (status !== STATUS.readyToDeploy.toLowerCase()) {
      plan.skipped = `status is "${item.status || 'empty'}", not "${STATUS.readyToDeploy}"`;
      return plan;
    }
    if (!dates[FIELDS.prod]) plan.set.push({ field: FIELDS.prod, date: day });
  }

  const keepsStatus = event === 'start' && VALIDATION_STATUSES.includes(status);
  if (status !== target.toLowerCase() && !keepsStatus) plan.status = target;
  if (plan.set.length === 0 && !plan.status) plan.skipped = 'nothing to change';
  return plan;
}

/**
 * The project fields an event needs, checked before anything is written: a renamed or removed field must stop the run
 * instead of leaving a task half updated.
 */
export function requiredFields(event) {
  if (event === 'start') return [FIELDS.start, FIELDS.status];
  if (event === 'merge') return [FIELDS.adjusted, FIELDS.status];
  if (event === 'release') return [FIELDS.prod, FIELDS.status];
  if (event === 'ready') return [FIELDS.status];
  throw new Error(`Unknown event "${event}"`);
}

// Checks that say nothing about the pull request: this workflow itself, and the advisory platform e2e tests (rolling
// OpenCTI / OpenAEV / XTM One images).
const IGNORED_CHECKS = (name) =>
  name.includes('PR and Issue Status Management') || name.includes('manage-pr-and-issues') || name.startsWith('run-e2e-platform-tests');
// Opt-out of the feature environment: without it, the pull request waits for its tests before being mergeable.
export const SKIP_FEATURE_ENV_LABEL = 'skip-feature-env';

/**
 * Whether a pull request is ready to merge: approved, every relevant check completed and passed (skipped counts), and
 * opted out of the feature environment. `reason` says what it waits for, for the logs.
 */
export function readyToMerge({ reviews = [], checkRuns = [], labels = [] }) {
  const hasApproval = reviews.some((review) => review.state === 'APPROVED');
  const relevant = checkRuns.filter((check) => !IGNORED_CHECKS(check.name));
  const checksPassed =
    relevant.length > 0 && relevant.every((check) => check.status === 'completed' && (check.conclusion === 'success' || check.conclusion === 'skipped'));

  if (!hasApproval && !checksPassed) return { ready: false, reason: 'waiting for both the approval and the checks' };
  if (!hasApproval) return { ready: false, reason: 'checks passed, waiting for the approval' };
  if (!checksPassed) return { ready: false, reason: 'approved, waiting for the checks to pass' };
  if (!labels.some((label) => label.name === SKIP_FEATURE_ENV_LABEL)) {
    return { ready: false, reason: `approved and checks passed, waiting for the feature environment tests (no "${SKIP_FEATURE_ENV_LABEL}" label)` };
  }
  return { ready: true, reason: 'approved, checks passed and no feature environment needed' };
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
    // Always the same shape, whatever the alert: title and url are null when the task was not read. repository
    // (owner/name) tells an issue of xtm-hub from one of xtm-hub-private with the same number.
    issues: issues.map((issue) => ({
      number: String(issue.number),
      repository: issue.repository ?? null,
      title: issue.title ?? null,
      url: issue.url ?? null,
    })),
    message,
  };
}
