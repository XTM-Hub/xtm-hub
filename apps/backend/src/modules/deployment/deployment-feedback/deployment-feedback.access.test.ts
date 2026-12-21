import { afterEach, describe, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import { HasRepliedSatisfaction } from '../../../__generated__/resolvers-types';
import { NotFoundErrorCode } from '../../../utils/error/error.code';
import { DeploymentFeedbackApp } from './deployment-feedback.app';

const OPERATION = `mutation ($input: GiveDeploymentFeedbackInput!) {
  giveDeploymentFeedback(input: $input) { success }
}`;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('giveDeploymentFeedback mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    // Mocked: the real feedback is stored on the user and sent to telemetry
    guarded: () =>
      vi
        .spyOn(DeploymentFeedbackApp, 'giveDeploymentFeedback')
        .mockResolvedValue({ success: true }),
    // The request belongs to Filigran: a caller whose selected organization is another one does not find it, and a
    // platform admin is no member of it
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      platformAdmin: NotFoundErrorCode.NotFound,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
    },
    prepare: async () => {
      const { bundle } = await TestHelper.deploymentRequest.createBundle({
        bundle: {
          organization_requester_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        },
      });
      return {
        variables: {
          input: {
            deploymentRequestId: bundle.id,
            answer: HasRepliedSatisfaction.Yes,
          },
        },
        expectedData: { giveDeploymentFeedback: { success: true } },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});
