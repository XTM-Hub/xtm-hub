import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { describe, expect, it, vi } from 'vitest';
import {
  contextSimpleUserSecondOrga,
  GRAPHQL_RESOLVE_INFO,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  PlatformContract,
  PlatformIdentifier,
  PlatformInput,
} from '../../__generated__/resolvers-types';
import { BadRequestErrorCode } from '../../utils/error/error.code';
import { ErrorType } from '../../utils/error/error.type';
import { RegistrationApp } from './registration.app';
import registrationResolver from './registration.resolver';

const platformInput: PlatformInput = {
  id: uuidv4(),
  url: 'http://example.com',
  title: 'My platform',
  contract: PlatformContract.Ce,
  version: 'X.Y.Z',
};

const INVALID_IDENTIFIER = {
  message: BadRequestErrorCode.InvalidIdentifier,
  extensions: { code: ErrorType.BadRequest },
};

describe('registration resolver identifiers', () => {
  describe('canUnregisterPlatform', () => {
    it.each([
      ['free text', 'not-a-uuid'],
      ['a Type:uuid identifier', `Platform:${uuidv4()}`],
    ])(
      'should answer a bad request for %s, before any lookup',
      async (_description, platformId) => {
        // Given
        const canUnregisterPlatform = vi.spyOn(
          RegistrationApp,
          'canUnregisterPlatform'
        );

        // When
        const call = registrationResolver.Query!.canUnregisterPlatform!(
          {},
          { input: { platformId } },
          contextSimpleUserSecondOrga,
          GRAPHQL_RESOLVE_INFO
        );

        // Then
        await expect(call).rejects.toMatchObject(INVALID_IDENTIFIER);
        expect(canUnregisterPlatform).not.toHaveBeenCalled();
      }
    );
  });

  describe('registerPlatform', () => {
    it.each([
      ['free text', 'not-a-uuid'],
      ['a Type:uuid identifier', `Organization:${uuidv4()}`],
      ['the global id of another type', toGlobalId('User', uuidv4())],
    ])(
      'should answer a bad request for %s, before any registration',
      async (_description, organizationId) => {
        // Given
        const registerPlatform = vi.spyOn(RegistrationApp, 'registerPlatform');

        // When
        const call = registrationResolver.Mutation!.registerPlatform!(
          {},
          {
            input: {
              organizationId,
              platform: platformInput,
              identifier: PlatformIdentifier.Opencti,
            },
          },
          contextSimpleUserSecondOrga,
          GRAPHQL_RESOLVE_INFO
        );

        // Then
        await expect(call).rejects.toMatchObject(INVALID_IDENTIFIER);
        expect(registerPlatform).not.toHaveBeenCalled();
      }
    );

    it('should register with the uuid of an Organization global id', async () => {
      // Given
      const registerPlatform = vi
        .spyOn(RegistrationApp, 'registerPlatform')
        .mockResolvedValue({ token: 'token', organizationName: 'Second' });

      // When
      await registrationResolver.Mutation!.registerPlatform!(
        {},
        {
          input: {
            organizationId: toGlobalId(
              'Organization',
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
            ),
            platform: platformInput,
            identifier: PlatformIdentifier.Opencti,
          },
        },
        contextSimpleUserSecondOrga,
        GRAPHQL_RESOLVE_INFO
      );

      // Then
      expect(registerPlatform).toHaveBeenCalledWith({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: platformInput,
        identifier: PlatformIdentifier.Opencti,
      });
    });
  });
});
