import { requestContext } from '../context/request.context';
import { UserLoadUserBy } from '../model/user';
import { AppLogsCategory, logApp } from './app-logger.util';

export enum AuditResult {
  Success = 'success',
  Failure = 'failure',
}

export type AuditTarget = Record<string, string | undefined>;

export interface AuditEntry {
  // The sensitive operation, such as the name of a mutation
  action: string;
  result: AuditResult;
  // Allow-listed identifiers of what the action touched. Never a secret, a token, a password or a raw input
  target: AuditTarget;
  // The caller. Unset for an anonymous call
  actor?: UserLoadUserBy;
  // The code the operation failed with, for a failure
  errorCode?: string;
}

const MAX_TARGET_VALUE_LENGTH = 200;

// Values come from the client: a bounded string keeps a request from bloating the log line
const boundTarget = (target: AuditTarget): AuditTarget =>
  Object.fromEntries(
    Object.entries(target)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [
        `target_${key}`,
        (value as string).slice(0, MAX_TARGET_VALUE_LENGTH),
      ])
  );

/**
 * One audit line: who (actor, selected organization, token, IP and user-agent from the request context), did what
 * (action), to which target, with which result. Searchable by the category AUDIT and `audit_action`.
 */
export const logAudit = ({
  action,
  result,
  target,
  actor,
  errorCode,
}: AuditEntry) => {
  const apiToken = requestContext.get()?.apiToken;
  const meta = {
    audit_action: action,
    audit_result: result,
    actor_email: actor?.email,
    auth_method: apiToken ? 'api_token' : 'session',
    api_token_id: apiToken?.id,
    error_code: errorCode,
    ...boundTarget(target),
    // Sets user_id and organization_id of the line
    user: actor,
  };
  if (result === AuditResult.Success) {
    logApp.info(`Audit: ${action}`, meta, AppLogsCategory.AUDIT);
    return;
  }
  logApp.warn(`Audit: ${action}`, meta, AppLogsCategory.AUDIT);
};
