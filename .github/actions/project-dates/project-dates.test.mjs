import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALERTS,
  ALERT_TYPES,
  FIELDS,
  FROZEN_STATUSES,
  buildAlert,
  dayOf,
  extractIssueNumbers,
  planUpdate,
  requiredFields,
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

test('start writes the Dev start date and warns when the Planned ETA is empty', () => {
  const plan = planUpdate('start', { status: 'Development', dates: {} }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.start, date: day }]);
  assert.deepEqual(plan.warnings, [ALERTS.plannedEtaMissing]);
});

test('start does not warn when the Planned ETA is set', () => {
  const plan = planUpdate('start', { status: 'Development', dates: { [FIELDS.planned]: '2026-12-01' } }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.start, date: day }]);
  assert.deepEqual(plan.warnings, []);
});

test('start never overwrites a Dev start date, and warns only once', () => {
  const plan = planUpdate('start', { status: 'Code review', dates: { [FIELDS.start]: '2026-11-20' } }, day);
  assert.deepEqual(plan.set, []);
  assert.deepEqual(plan.warnings, []);
  assert.match(plan.skipped, /already 2026-11-20/);
});

test('merge overwrites the Adjusted ETA so the latest merge wins', () => {
  const plan = planUpdate('merge', { status: 'Code review', dates: { [FIELDS.adjusted]: '2026-11-01' } }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.adjusted, date: day }]);
});

test('release sets the Prod date and Done for a task in Ready to Deploy', () => {
  const plan = planUpdate('release', { status: 'Ready to Deploy', dates: {} }, day);
  assert.deepEqual(plan.set, [{ field: FIELDS.prod, date: day }]);
  assert.equal(plan.status, 'Done');
});

test('release keeps an existing Prod date but still moves the task to Done', () => {
  const plan = planUpdate('release', { status: 'Ready to Deploy', dates: { [FIELDS.prod]: '2026-11-10' } }, day);
  assert.deepEqual(plan.set, []);
  assert.equal(plan.status, 'Done');
});

test('release ignores a task that is not in Ready to Deploy', () => {
  const plan = planUpdate('release', { status: 'Code review', dates: {} }, day);
  assert.deepEqual(plan.set, []);
  assert.equal(plan.status, null);
  assert.ok(plan.skipped);
});

test('done, cancelled and archived tasks are never modified', () => {
  for (const status of ['Done', 'Cancelled', 'Archived']) {
    for (const event of ['start', 'merge', 'release']) {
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
  assert.deepEqual(requiredFields('start'), [FIELDS.start, FIELDS.planned]);
  assert.deepEqual(requiredFields('merge'), [FIELDS.adjusted]);
  assert.deepEqual(requiredFields('release'), [FIELDS.prod, FIELDS.status]);
  assert.throws(() => requiredFields('other'), /Unknown event/);
});

test('frozen statuses are lowercase, as planUpdate compares them', () => {
  assert.deepEqual(FROZEN_STATUSES, ['done', 'cancelled', 'archived']);
});

test('dayOf is the UTC day of the event, so a rerun the next day keeps the date', () => {
  assert.equal(dayOf('2026-11-26T23:59:59Z'), '2026-11-26');
  assert.equal(dayOf('2026-11-27T00:00:01Z'), '2026-11-27');
  assert.equal(dayOf(''), new Date().toISOString().slice(0, 10));
  assert.throws(() => dayOf('not a date'), /Invalid event date/);
});

test('buildAlert carries everything n8n needs to handle the alert', () => {
  const body = buildAlert({
    type: ALERTS.plannedEtaMissing,
    message: 'Development started without a Planned ETA: #12 Add dates.',
    issues: [{ number: '12', title: 'Add dates', url: 'https://example.test/12' }],
    event: 'start',
    repository: 'XTM-Hub/xtm-hub',
    runUrl: 'https://example.test/run/1',
    pullRequest: { number: '5', url: 'https://example.test/pr/5', author: 'dev' },
    now: new Date('2026-11-26T10:00:00Z'),
  });
  assert.deepEqual(body, {
    source: 'xtm-hub/project-dates',
    type: 'planned_eta_missing',
    severity: 'warning',
    event: 'start',
    repository: 'XTM-Hub/xtm-hub',
    occurred_at: '2026-11-26T10:00:00.000Z',
    run_url: 'https://example.test/run/1',
    pull_request: { number: '5', url: 'https://example.test/pr/5', author: 'dev' },
    release: null,
    issues: [{ number: '12', title: 'Add dates', url: 'https://example.test/12' }],
    message: 'Development started without a Planned ETA: #12 Add dates.',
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
