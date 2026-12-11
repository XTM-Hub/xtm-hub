// Keeps the project items of the issues a pull request or a release carries up to date: Status and dates.
//   node project-dates.mjs --event start|merge|ready --issues 12,xtm-hub-private#34 [--pr-number 5 --pr-url ... --pr-author ... --pr-draft true]
//   node project-dates.mjs --event release --tag v3.261126.0 --previous-tag v3.261124.0
// `ready` reads the pull request (reviews, checks, labels) and moves the tasks to Ready to Merge when it is ready.
// `--event-date` is the ISO timestamp the written date comes from (the merge, the release run), now when absent.
// `--dry-run` reads everything and writes nothing. Failures on one issue never stop the others.
import { parseArgs } from 'node:util';
import {
  ALERTS,
  EVENTS,
  FIELDS,
  PRIVATE_REPOSITORY,
  buildAlert,
  dayOf,
  extractIssueRefs,
  parseIssueRef,
  planUpdate,
  readyToMerge,
  requiredFields,
  targetStatus,
} from './project-dates-lib.mjs';

const { values: args } = parseArgs({
  options: {
    event: { type: 'string' },
    issues: { type: 'string', default: '' },
    tag: { type: 'string', default: '' },
    'previous-tag': { type: 'string', default: '' },
    'pr-number': { type: 'string', default: '' },
    'pr-url': { type: 'string', default: '' },
    'pr-author': { type: 'string', default: '' },
    'pr-draft': { type: 'string', default: '' },
    'event-date': { type: 'string', default: '' },
    'dry-run': { type: 'boolean', default: false },
  },
});

const token = process.env.GH_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const [owner, repo] = (repository || '').split('/');
const organization = process.env.ORGANIZATION || owner;
const projectNumber = parseInt(process.env.PROJECT_NUMBER || '1', 10);
const apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com';
const webhookUrl = process.env.ALERT_WEBHOOK_URL || '';
// Nothing may keep the workflow waiting: every request, the reading of its body included, has a deadline.
const GITHUB_TIMEOUT_MS = 30_000;
const WEBHOOK_TIMEOUT_MS = 10_000;
const runUrl = process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${repository}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : '';
const dryRun = args['dry-run'];

if (!token || !repository || !EVENTS.includes(args.event)) {
  console.error(`Usage: GH_TOKEN and GITHUB_REPOSITORY are required, --event is one of ${EVENTS.join(', ')}`);
  process.exit(1);
}

// The pull request an alert is about. `ready` completes it with what it reads from GitHub.
const prNumber = args['pr-number'];
const pullRequestInfo = prNumber
  ? {
      number: prNumber,
      url: args['pr-url'] || `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${repository}/pull/${prNumber}`,
      author: args['pr-author'],
    }
  : null;
const draft = args['pr-draft'] === 'true';

// Every alert is shown as a workflow annotation and sent to the n8n webhook at the end of the run.
const alerts = [];
function alert(type, message, issues = []) {
  console.log(`::warning::${message}`);
  alerts.push({ type, message, issues });
}

async function sendAlerts() {
  if (alerts.length === 0) return;
  if (!webhookUrl) {
    console.log('ALERT_WEBHOOK_URL is not set, no alert sent to n8n');
    return;
  }
  if (dryRun) return;
  const pullRequest = pullRequestInfo;
  const release = args.event === 'release' ? { tag: args.tag, previous_tag: args['previous-tag'] || null } : null;
  for (const { type, message, issues } of alerts) {
    try {
      const body = buildAlert({ type, message, issues, event: args.event, repository, runUrl, pullRequest, release });
      await post(webhookUrl, body);
      console.log(`Alert "${type}" sent to n8n`);
    } catch (error) {
      // An alert never fails the workflow, and the URL may carry a secret: do not print it.
      console.log(`::warning::Alert "${type}" not sent: ${error.message.replace(webhookUrl, '[webhook]')}`);
    }
  }
}

// The project token belongs to GitHub requests only. The webhook is another service and never receives it.
async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${url} failed with ${response.status}`);
  return response.json();
}

async function post(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  // The answer of the webhook is not read: only whether it accepted the alert matters.
  await response.body?.cancel();
  if (!response.ok) throw new Error(`POST failed with ${response.status}`);
}

async function graphql(query, variables) {
  const body = await request(`${apiUrl}/graphql`, { method: 'POST', body: JSON.stringify({ query, variables }) });
  if (body.errors) throw new Error(body.errors.map((e) => e.message).join('; '));
  return body.data;
}

const rest = (path) => request(`${apiUrl}${path}`);

/** Every page of a GitHub list. `pick` takes the array out of the page (check runs come in an object). */
async function restAll(path, pick = (page) => page) {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = pick(await rest(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`));
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

/** The pull request, its reviews and the check runs of its head: what decides Ready to Merge. */
async function loadPullRequestState(number) {
  const pullRequest = await rest(`/repos/${repository}/pulls/${number}`);
  const [reviews, checkRuns] = await Promise.all([
    restAll(`/repos/${repository}/pulls/${number}/reviews`),
    restAll(`/repos/${repository}/commits/${pullRequest.head.sha}/check-runs`, (page) => page.check_runs),
  ]);
  return { pullRequest, reviews, checkRuns };
}

async function loadProject() {
  const data = await graphql(
    `query($org: String!, $number: Int!) {
      organization(login: $org) {
        projectV2(number: $number) {
          id
          fields(first: 50) {
            nodes {
              ... on ProjectV2Field { id name dataType }
              ... on ProjectV2SingleSelectField { id name options { id name } }
            }
          }
        }
      }
    }`,
    { org: organization, number: projectNumber },
  );
  const project = data.organization.projectV2;
  const fields = new Map(project.fields.nodes.filter((field) => field?.name).map((field) => [field.name, field]));
  return { id: project.id, fields };
}

async function loadItem(issueRepo, issueNumber) {
  const data = await graphql(
    `query($owner: String!, $repo: String!, $number: Int!) {
      repository(owner: $owner, name: $repo) {
        issue(number: $number) {
          title
          url
          projectItems(first: 10) {
            nodes {
              id
              project { number }
              fieldValues(first: 50) {
                nodes {
                  __typename
                  ... on ProjectV2ItemFieldSingleSelectValue { field { ... on ProjectV2SingleSelectField { name } } name }
                  ... on ProjectV2ItemFieldDateValue { field { ... on ProjectV2Field { name } } date }
                }
              }
            }
          }
        }
      }
    }`,
    { owner, repo: issueRepo, number: issueNumber },
  );
  const issue = data.repository.issue;
  const projectItem = issue?.projectItems.nodes.find((node) => node.project.number === projectNumber);
  if (!projectItem) return null;

  const dates = {};
  let status = '';
  for (const value of projectItem.fieldValues.nodes) {
    if (value.__typename === 'ProjectV2ItemFieldSingleSelectValue' && value.field?.name === FIELDS.status) status = value.name;
    if (value.__typename === 'ProjectV2ItemFieldDateValue' && value.field?.name) dates[value.field.name] = value.date;
  }
  return { id: projectItem.id, title: issue.title, url: issue.url, status, dates };
}

async function writeField(project, itemId, field, value) {
  await graphql(
    `mutation($project: ID!, $item: ID!, $field: ID!, $value: ProjectV2FieldValue!) {
      updateProjectV2ItemFieldValue(input: { projectId: $project, itemId: $item, fieldId: $field, value: $value }) {
        projectV2Item { id }
      }
    }`,
    { project: project.id, item: itemId, field: field.id, value },
  );
}

/** Issue references (see extractIssueRefs) of the pull requests merged between two release tags. */
async function issuesOfRelease(tag, previousTag) {
  const shas = [];
  for (let page = 1; ; page++) {
    const range = `${encodeURIComponent(previousTag)}...${encodeURIComponent(tag)}`;
    const compare = await rest(`/repos/${repository}/compare/${range}?per_page=100&page=${page}`);
    shas.push(...compare.commits.map((commit) => commit.sha));
    if (compare.commits.length < 100) break;
  }

  const pullRequests = new Map();
  for (const sha of shas) {
    for (const pr of await rest(`/repos/${repository}/commits/${sha}/pulls`)) {
      if (pr.merged_at) pullRequests.set(pr.number, pr);
    }
  }
  console.log(`${tag}: ${shas.length} commit(s), ${pullRequests.size} merged pull request(s) since ${previousTag}`);
  return [...new Set([...pullRequests.values()].flatMap((pr) => extractIssueRefs(pr)))];
}

/** "#12" or "xtm-hub-private#12", for the logs and the alerts. */
const labelOf = (ref) => (String(ref).includes('#') ? String(ref) : `#${ref}`);

/** Tasks as alert entries; the title and url are known only for the tasks that were read. */
function taskRefs(refs) {
  return refs.map((ref) => {
    try {
      const { repository: name, number } = parseIssueRef(ref);
      return { number, repository: `${owner}/${name || repo}` };
    } catch {
      return { number: ref, repository: null };
    }
  });
}

async function main() {
  const day = dayOf(args['event-date']);
  let issueRefs = args.issues
    .split(',')
    .map((ref) => ref.trim())
    .filter(Boolean);
  if (args.event === 'ready') {
    if (!prNumber) throw new Error('--pr-number is required for the ready event');
    const { pullRequest, reviews, checkRuns } = await loadPullRequestState(prNumber);
    pullRequestInfo.author ||= pullRequest.user?.login || '';
    const verdict = readyToMerge({ reviews, checkRuns, labels: pullRequest.labels });
    console.log(`Pull request #${prNumber}: ${verdict.reason}`);
    if (!verdict.ready) return;
  }
  if (args.event === 'release') {
    if (!args.tag || !args['previous-tag']) {
      alert(ALERTS.previousTagMissing, `No release tag before ${args.tag || 'this release'}, no Prod date written`);
      return;
    }
    issueRefs = await issuesOfRelease(args.tag, args['previous-tag']);
  }
  if (issueRefs.length === 0) {
    console.log('No issue to update');
    return;
  }

  // Everything the event writes or reads must exist before the first task is touched: a renamed field would otherwise
  // leave a task half updated (Done without a Prod date, which a rerun cannot repair).
  const project = await loadProject();
  const missingFields = requiredFields(args.event).filter((name) => !project.fields.has(name));
  if (missingFields.length > 0) {
    alert(
      ALERTS.fieldNotFound,
      `Project field(s) not found: ${missingFields.map((name) => `"${name}"`).join(', ')}. Nothing written for ${issueRefs.map(labelOf).join(', ')}`,
      taskRefs(issueRefs),
    );
    return;
  }
  const statusField = project.fields.get(FIELDS.status);
  const targetName = targetStatus(args.event, { draft });
  const targetOption = statusField.options?.find((option) => option.name.toLowerCase() === targetName.toLowerCase());
  if (!targetOption) {
    alert(ALERTS.statusNotFound, `Status "${targetName}" not found, nothing written for ${issueRefs.map(labelOf).join(', ')}`, taskRefs(issueRefs));
    return;
  }

  for (const ref of issueRefs) {
    const task = labelOf(ref);
    let issueRepository = repository;
    try {
      const parsed = parseIssueRef(ref);
      const issueRepo = parsed.repository || repo;
      issueRepository = `${owner}/${issueRepo}`;
      // Only the two repositories of the project: a reference to any other one is never followed.
      if (issueRepo !== repo && issueRepo !== PRIVATE_REPOSITORY) {
        console.log(`${task}: ${issueRepository} is not tracked by this action, skipping`);
        continue;
      }
      const item = await loadItem(issueRepo, parsed.number);
      if (!item) {
        console.log(`${task} is not in project #${projectNumber}, skipping`);
        continue;
      }

      const plan = planUpdate(args.event, item, day, { draft });
      if (plan.skipped) {
        console.log(`${task} skipped: ${plan.skipped}`);
        continue;
      }

      for (const { field: name, date } of plan.set) {
        console.log(`${task}: ${name} = ${date}`);
        if (!dryRun) await writeField(project, item.id, project.fields.get(name), { date });
      }
      if (plan.status) {
        console.log(`${task}: ${FIELDS.status} ${item.status || 'empty'} -> ${plan.status}`);
        if (!dryRun) await writeField(project, item.id, statusField, { singleSelectOptionId: targetOption.id });
      }
    } catch (error) {
      if (/Could not resolve to an Issue/.test(error.message)) {
        // A "#123" in a pull request can be a pull request rather than an issue.
        console.log(`${task} is not an issue of ${issueRepository}, skipping`);
      } else if (/Could not resolve to a Repository/.test(error.message)) {
        // The token does not see the repository: the project GitHub App is not installed on it, or without Issues read.
        alert(
          ALERTS.updateFailed,
          `${task} not updated: the token cannot read ${issueRepository} (is the project GitHub App installed on it, with Issues read?)`,
          taskRefs([ref]),
        );
      } else {
        alert(ALERTS.updateFailed, `${task} not updated: ${error.message}`, taskRefs([ref]));
      }
    }
  }
}

try {
  await main();
} catch (error) {
  alert(ALERTS.scriptFailed, `project-dates failed: ${error.message}`);
  process.exitCode = 1;
}
await sendAlerts();
