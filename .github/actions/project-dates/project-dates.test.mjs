import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALERTS,
  ALERT_TYPES,
  FIELDS,
  STATUS,
  buildAlert,
  dayOf,
  extractIssueNumbers,
  planUpdate,
  readyToMerge,
  requiredFields,
  targetStatus,
} from './project-dates-lib.mjs';

const day = '2026-11-26';

test('extractIssueNumbers reads the title and the body but not the release notes', () => {
  const body = 'Related #12\n\n## Release notes\nFixes #99 for users\n\n## Other\nSee #13';
  assert.deepEqual(extractIssueNumbers({ title: 'feat: dates (#14)', body }).sort(), ['12', '13', '14']);
  assert.deepEqual(extractIssueNumbers({}), []);
});

test('extractIssueNumbers keeps ignoring the subsections of the release notes', () => {
  const body = '#12\n\n## Release notes\n### Fixes\nFixes #99\n#### Details\n#98\n## Other\nSee #13';
  assert.deepEqual(extractIssueNumbers({ body }).sort(), ['12', '13']);
});

test('extractIssueNumbers resumes at a heading of the same or a higher level', () => {
  assert.deepEqual(extractIssueNumbers({ body: '### Release notes\n#99\n### Context\n#12' }), ['12']);
  assert.deepEqual(extractIssueNumbers({ body: '### Release notes\n#99\n## Context\n#12' }), ['12']);
  assert.deepEqual(extractIssueNumbers({ body: '## Release notes\n#99' }), []);
  // "#12 title" at the start of a line is a reference, not a heading
  assert.deepEqual(extractIssueNumbers({ body: '## Release notes\n#99\n## Related\n#12 is the issue' }), ['12']);
});

test('start writes the Dev start date and moves a draft to Development', () => {
  const plan = planUpdate('start', { status: 'Backlog', dates: {} }, day, { draft: true });
  assert.deepEqual(plan.set, [{ field: FIELDS.start, date: day }]);
  assert.equal(plan.status, STATUS.development);
});

test('start moves a draft to Development and a pull request in review to Code review', () => {
  assert.equal(targetStatus('start', { draft: true }), STATUS.development);
  assert.equal(targetStatus('start', { draft: false }), STATUS.codeReview);
  assert.equal(planUpdate('start', { status: 'Development', dates: {} }, day, { draft: false }).status, STATUS.codeReview);
  assert.equal(planUpdate('start', { status: 'Code review', dates: {} }, day, { draft: true }).status, STATUS.development);
});

test('start never overwrites a Dev start date, but still moves the status', () => {
  const plan = planUpdate('start', { status: 'Backlog', dates: { [FIELDS.start]: '2026-11-20' } }, day);
  assert.deepEqual(plan.set, []);
  assert.equal(plan.status, STATUS.codeReview);
});

test('start has nothing to do when the date is set and the status already right', () => {
  const plan = planUpdate('start', { status: 'Code review', dates: { [FIELDS.start]: '2026-11-20' } }, day);
  assert.deepEqual(plan.set, []);
  assert.equal(plan.status, null);
  assert.equal(plan.skipped, 'nothing to change');
});

test('start keeps a task in Product Testing or Ready to Merge, whatever the pull request does', () => {
  for (const status of ['Product Testing', 'Ready to Merge']) {
    for (const draft of [true, false]) {
      const plan = planUpdate('start', { status, dates: { [FIELDS.start]: '2026-11-20' } }, day, { draft });
      assert.equal(plan.status, null, `${status}, draft ${draft}`);
      assert.equal(plan.skipped, 'nothing to change');
    }
  }
});

test('start still writes an empty Dev start date on a task in Product Testing', () => {
  const plan = planUpdate('start', { status: 'Product Testing', dates: {} }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.start, date: day }]);
  assert.equal(plan.status, null);
});

test('start still takes the other statuses to Development or Code review', () => {
  for (const status of ['Ready for Dev', 'Warning', 'Blocked', 'Cross-Team review', 'Ready to Deploy']) {
    assert.equal(planUpdate('start', { status, dates: {} }, day).status, STATUS.codeReview, status);
  }
});

test('merge overwrites the Adjusted ETA so the latest merge wins, and moves to Ready to Deploy', () => {
  const plan = planUpdate('merge', { status: 'Code review', dates: { [FIELDS.adjusted]: '2026-11-01' } }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.adjusted, date: day }]);
  assert.equal(plan.status, STATUS.readyToDeploy);
});

test('merge rewrites the Adjusted ETA of a task already in Ready to Deploy, without a status change', () => {
  const plan = planUpdate('merge', { status: 'Ready to Deploy', dates: {} }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.adjusted, date: day }]);
  assert.equal(plan.status, null);
});

test('ready moves a task to Ready to Merge, once', () => {
  assert.equal(planUpdate('ready', { status: 'Code review', dates: {} }, day).status, STATUS.readyToMerge);
  const again = planUpdate('ready', { status: 'Ready to Merge', dates: {} }, day);
  assert.equal(again.status, null);
  assert.match(again.skipped, /Ready to Merge/);
});

test('release sets the Prod date and Done for a task in Ready to Deploy', () => {
  const plan = planUpdate('release', { status: 'Ready to Deploy', dates: {} }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.prod, date: day }]);
  assert.equal(plan.status, STATUS.done);
});

test('release keeps an existing Prod date but still moves the task to Done', () => {
  const plan = planUpdate('release', { status: 'Ready to Deploy', dates: { [FIELDS.prod]: '2026-11-10' } }, day);
  assert.deepEqual(plan.set, []);
  assert.equal(plan.status, STATUS.done);
});

test('release ignores a task that is not in Ready to Deploy', () => {
  const plan = planUpdate('release', { status: 'Code review', dates: {} }, day);
  assert.deepEqual(plan.set, []);
  assert.equal(plan.status, null);
  assert.ok(plan.skipped);
});

test('done, cancelled and archived tasks are never modified', () => {
  for (const status of ['Done', 'Cancelled', 'Archived']) {
    for (const event of ['start', 'merge', 'release', 'ready']) {
      const plan = planUpdate(event, { status, dates: {} }, day);
      assert.deepEqual(plan.set, [], `${event} on ${status}`);
      assert.equal(plan.status, null);
    }
  }
});

test('an unknown event is rejected', () => {
  assert.throws(() => planUpdate('other', { status: 'Development', dates: {} }, day), /Unknown event/);
});

test('every event needs its own project fields, and an unknown event is rejected', () => {
  assert.deepEqual(requiredFields('start'), [FIELDS.start, FIELDS.status]);
  assert.deepEqual(requiredFields('merge'), [FIELDS.adjusted, FIELDS.status]);
  assert.deepEqual(requiredFields('release'), [FIELDS.prod, FIELDS.status]);
  assert.deepEqual(requiredFields('ready'), [FIELDS.status]);
  assert.throws(() => requiredFields('other'), /Unknown event/);
  assert.throws(() => targetStatus('other'), /Unknown event/);
});

const approved = [{ state: 'APPROVED' }];
const passed = [{ name: 'Check quality backend', status: 'completed', conclusion: 'success' }, { name: 'deploy-feature-env', status: 'completed', conclusion: 'skipped' }];
const skipLabel = [{ name: 'skip-feature-env' }];

test('readyToMerge needs the approval, the passed checks and the skip-feature-env label', () => {
  assert.equal(readyToMerge({ reviews: approved, checkRuns: passed, labels: skipLabel }).ready, true);
  assert.match(readyToMerge({ reviews: [], checkRuns: passed, labels: skipLabel }).reason, /waiting for the approval/);
  assert.match(readyToMerge({ reviews: [{ state: 'COMMENTED' }], checkRuns: passed, labels: skipLabel }).reason, /approval/);
  assert.match(readyToMerge({ reviews: approved, checkRuns: [], labels: skipLabel }).reason, /waiting for the checks/);
  assert.match(readyToMerge({ reviews: [], checkRuns: [], labels: skipLabel }).reason, /both/);
  const noLabel = readyToMerge({ reviews: approved, checkRuns: passed, labels: [{ name: 'bug' }] });
  assert.equal(noLabel.ready, false);
  assert.match(noLabel.reason, /feature environment/);
});

test('readyToMerge waits for running or failed checks, and ignores this workflow and the platform e2e tests', () => {
  const running = [...passed, { name: 'Check quality e2e', status: 'in_progress', conclusion: null }];
  assert.equal(readyToMerge({ reviews: approved, checkRuns: running, labels: skipLabel }).ready, false);
  const failed = [...passed, { name: 'Check quality e2e', status: 'completed', conclusion: 'failure' }];
  assert.equal(readyToMerge({ reviews: approved, checkRuns: failed, labels: skipLabel }).ready, false);
  const ignored = [
    ...passed,
    { name: 'manage-pr-and-issues', status: 'in_progress', conclusion: null },
    { name: 'PR and Issue Status Management / manage-pr-and-issues', status: 'in_progress', conclusion: null },
    { name: 'run-e2e-platform-tests (opencti)', status: 'completed', conclusion: 'failure' },
  ];
  assert.equal(readyToMerge({ reviews: approved, checkRuns: ignored, labels: skipLabel }).ready, true);
  // only ignored checks: nothing says the checks passed
  assert.equal(readyToMerge({ reviews: approved, checkRuns: [ignored[3]], labels: skipLabel }).ready, false);
});

test('dayOf is the UTC day of the event, so a rerun the next day keeps the date', () => {
  assert.equal(dayOf('2026-11-26T23:59:59Z'), '2026-11-26');
  assert.equal(dayOf('2026-11-27T00:00:01Z'), '2026-11-27');
  assert.equal(dayOf(''), new Date().toISOString().slice(0, 10));
  assert.throws(() => dayOf('not a date'), /Invalid event date/);
});

test('buildAlert carries everything n8n needs to handle the alert', () => {
  const body = buildAlert({
    type: ALERTS.updateFailed,
    message: '#12 not updated: GitHub answered 502.',
    issues: [{ number: '12', title: 'Add dates', url: 'https://example.test/12' }],
    event: 'start',
    repository: 'XTM-Hub/xtm-hub',
    runUrl: 'https://example.test/run/1',
    pullRequest: { number: '5', url: 'https://example.test/pr/5', author: 'dev' },
    now: new Date('2026-11-26T10:00:00Z'),
  });
  assert.deepEqual(body, {
    source: 'xtm-hub/project-dates',
    type: 'update_failed',
    severity: 'warning',
    event: 'start',
    repository: 'XTM-Hub/xtm-hub',
    occurred_at: '2026-11-26T10:00:00.000Z',
    run_url: 'https://example.test/run/1',
    pull_request: { number: '5', url: 'https://example.test/pr/5', author: 'dev' },
    release: null,
    issues: [{ number: '12', title: 'Add dates', url: 'https://example.test/12' }],
    message: '#12 not updated: GitHub answered 502.',
  });
});

test('buildAlert leaves optional context empty and rejects an unknown type', () => {
  const body = buildAlert({ type: 'previous_tag_missing', message: 'No previous tag', event: 'release', repository: 'r' });
  assert.equal(body.run_url, null);
  assert.equal(body.pull_request, null);
  assert.deepEqual(body.issues, []);
  // an issue known by its number only has the same shape as a task that was read
  const bare = buildAlert({ type: 'update_failed', message: 'x', issues: [{ number: 7 }], event: 'merge', repository: 'r' });
  assert.deepEqual(bare.issues, [{ number: '7', title: null, url: null }]);
  assert.throws(() => buildAlert({ type: 'other', message: 'x' }), /Unknown alert type/);
  assert.deepEqual(ALERT_TYPES.sort(), Object.values(ALERTS).sort());
});
