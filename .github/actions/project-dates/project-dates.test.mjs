import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALERTS,
  ALERT_TYPES,
  FIELDS,
  PRIVATE_REPOSITORY,
  STATUS,
  buildAlert,
  canWrite,
  dayOf,
  extractIssueRefs,
  isPrivateRef,
  parseIssueRef,
  planUpdate,
  readyToMerge,
  requiredFields,
  targetStatus,
  titleIssueProblem,
  titleIssueRef,
} from './project-dates-lib.mjs';

const day = '2026-11-26';

test('extractIssueRefs reads the title and the body but not the release notes', () => {
  const body = 'Related #12\n\n## Release notes\nFixes #99 for users\n\n## Other\nSee #13';
  assert.deepEqual(extractIssueRefs({ title: 'feat: dates (#14)', body }).sort(), ['12', '13', '14']);
  assert.deepEqual(extractIssueRefs({}), []);
});

test('extractIssueRefs keeps ignoring the subsections of the release notes', () => {
  const body = '#12\n\n## Release notes\n### Fixes\nFixes #99\n#### Details\n#98\n## Other\nSee #13';
  assert.deepEqual(extractIssueRefs({ body }).sort(), ['12', '13']);
});

test('extractIssueRefs resumes at a heading of the same or a higher level', () => {
  assert.deepEqual(extractIssueRefs({ body: '### Release notes\n#99\n### Context\n#12' }), ['12']);
  assert.deepEqual(extractIssueRefs({ body: '### Release notes\n#99\n## Context\n#12' }), ['12']);
  assert.deepEqual(extractIssueRefs({ body: '## Release notes\n#99' }), []);
  // "#12 title" at the start of a line is a reference, not a heading
  assert.deepEqual(extractIssueRefs({ body: '## Release notes\n#99\n## Related\n#12 is the issue' }), ['12']);
});

test('extractIssueRefs reads every form of reference to an issue of xtm-hub-private', () => {
  const body = 'Closes XTM-Hub/xtm-hub-private#151\nSee private#152, xtm-hub-private#153 and https://github.com/XTM-Hub/xtm-hub-private/issues/154\nRelated #12';
  assert.deepEqual(
    extractIssueRefs({ title: 'fix: headers (private#155)', body }).sort(),
    ['12', ...[151, 152, 153, 154, 155].map((n) => `${PRIVATE_REPOSITORY}#${n}`)].sort(),
  );
});

test('extractIssueRefs never reads a private reference as an issue of xtm-hub', () => {
  assert.deepEqual(extractIssueRefs({ body: 'Fixes private#151' }), ['xtm-hub-private#151']);
  assert.deepEqual(extractIssueRefs({ body: 'Fixes XTM-Hub/xtm-hub-private#151' }), ['xtm-hub-private#151']);
  assert.deepEqual(extractIssueRefs({ title: 'fix: x (PRIVATE#151)' }), ['xtm-hub-private#151']);
});

test('extractIssueRefs reads the full forms of xtm-hub and ignores the other repositories', () => {
  const body = 'XTM-Hub/xtm-hub#12, xtm-hub#14 and https://github.com/XTM-Hub/xtm-hub/issues/13\nOpenCTI-Platform/opencti#99, FiligranHQ/other#98';
  assert.deepEqual(extractIssueRefs({ body }).sort(), ['12', '13', '14']);
});

test('extractIssueRefs ignores the private references of the release notes too', () => {
  assert.deepEqual(extractIssueRefs({ body: 'private#1\n## Release notes\nFixes private#99' }), ['xtm-hub-private#1']);
});

test('parseIssueRef reads both forms of reference and rejects anything else', () => {
  assert.deepEqual(parseIssueRef('12'), { repository: null, number: 12 });
  assert.deepEqual(parseIssueRef(' xtm-hub-private#151 '), { repository: 'xtm-hub-private', number: 151 });
  assert.throws(() => parseIssueRef('abc'), /Invalid issue reference/);
  assert.throws(() => parseIssueRef('#12'), /Invalid issue reference/);
});

test('isPrivateRef tells the issues of xtm-hub-private from the ones of xtm-hub', () => {
  assert.equal(isPrivateRef('xtm-hub-private#151'), true);
  assert.equal(isPrivateRef('151'), false);
});

test('canWrite accepts the roles that can write to the repository only', () => {
  for (const role of ['admin', 'maintain', 'write', 'Write']) assert.equal(canWrite(role), true, role);
  for (const role of ['triage', 'read', 'none', '', null, undefined]) assert.equal(canWrite(role), false, String(role));
});

test('titleIssueRef reads the issue a title ends with, in both forms', () => {
  assert.equal(titleIssueRef('fix(ci): x (#4651)'), '4651');
  assert.equal(titleIssueRef('fix(security): headers (private#170)'), 'xtm-hub-private#170');
  assert.equal(titleIssueRef('fix: x (#12) and more'), null);
  assert.equal(titleIssueRef(''), null);
  assert.equal(titleIssueRef(undefined), null);
});

test('titleIssueProblem accepts an open issue only', () => {
  assert.equal(titleIssueProblem('151', { state: 'open' }), null);
  assert.equal(titleIssueProblem('xtm-hub-private#151', { state: 'open' }), null);
});

test('titleIssueProblem rejects a closed issue and points at the other repository', () => {
  const local = titleIssueProblem('151', { state: 'closed' });
  assert.match(local, /xtm-hub#151, which is closed: reopen it/);
  assert.match(local, /\(private#151\) if you meant XTM-Hub\/xtm-hub-private#151/);
  const remote = titleIssueProblem('xtm-hub-private#151', { state: 'closed' });
  assert.match(remote, /xtm-hub-private#151, which is closed/);
  assert.match(remote, /\(#151\) if you meant an issue of xtm-hub/);
});

test('titleIssueProblem rejects a missing issue and a pull request', () => {
  assert.match(titleIssueProblem('99999', null), /xtm-hub#99999, which does not exist/);
  assert.match(titleIssueProblem('4652', { state: 'open', pull_request: {} }), /is a pull request, not an issue/);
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
    issues: [{ number: '12', repository: 'XTM-Hub/xtm-hub', title: 'Add dates', url: 'https://example.test/12' }],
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
    issues: [{ number: '12', repository: 'XTM-Hub/xtm-hub', title: 'Add dates', url: 'https://example.test/12' }],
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
  assert.deepEqual(bare.issues, [{ number: '7', repository: null, title: null, url: null }]);
  assert.throws(() => buildAlert({ type: 'other', message: 'x' }), /Unknown alert type/);
  assert.deepEqual(ALERT_TYPES.sort(), Object.values(ALERTS).sort());
});
