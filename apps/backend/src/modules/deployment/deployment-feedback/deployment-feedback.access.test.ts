import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import { HasRepliedSatisfaction } from '../../../__generated__/resolvers-types';
import { NotFoundErrorCode } from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { DeploymentFeedbackApp } from './deployment-feedback.app';

const OPERATION = `mutation ($input: GiveDeploymentFeedbackInput!) {
  giveDeploymentFeedback(input: $input) { success }
}`;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('giveDeploymentFeedback mutation', () => {
  const executeAs = TestHelper.useGraphqlAs();

  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    // Mocked: the real feedback is stored on the user and sent to telemetry
    guarded: () =>
      vi
        .spyOn(DeploymentFeedbackApp, 'giveDeploymentFeedback')
        .mockResolvedValue({ success: true }),
    // The request belongs to Filigran: a caller whose selected organization is another one does not find it
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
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

  it('should refuse a platform admin with NOT_FOUND when the request does not exist', async () => {
    // Given
    const spy = vi.spyOn(DeploymentFeedbackApp, 'giveDeploymentFeedback');

    // When
    const { errors } = await executeAs('platformAdmin', OPERATION, {
      input: {
        deploymentRequestId: uuidv4(),
        answer: HasRepliedSatisfaction.Yes,
      },
    });

    // Then
    expect(errors).toMatchObject([
      {
        message: NotFoundErrorCode.NotFound,
        extensions: { code: ErrorType.NotFound },
      },
    ]);
    expect(spy).not.toHaveBeenCalled();
  });
});
