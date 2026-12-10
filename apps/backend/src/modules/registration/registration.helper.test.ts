import { afterEach, describe, expect, it } from 'vitest';
import {
  PlatformContract,
  PlatformIdentifier,
} from '../../__generated__/resolvers-types';
import { RequiredPlatformVersions } from '../../utils/required-platform-version';
import { RegistrationHelper } from './registration.helper';

describe('registration helper', () => {
  describe('shouldUpdateContractFromRefresh', () => {
    it.each([
      [true, PlatformContract.Ce, PlatformContract.Ee, 'licence activated'],
      [true, PlatformContract.Ee, PlatformContract.Ce, 'licence removed'],
      [false, PlatformContract.Ce, PlatformContract.Ce, 'unchanged contract'],
      [false, PlatformContract.Ee, undefined, 'platform older than the field'],
      [false, PlatformContract.Ee, null, 'explicit null'],
      [false, PlatformContract.Trial, PlatformContract.Ee, 'trial kept'],
      [
        false,
        PlatformContract.Trial,
        PlatformContract.Ce,
        'expired trial kept',
      ],
      [false, PlatformContract.Ce, PlatformContract.Trial, 'trial never set'],
    ])(
      'should return %s when the stored contract is %s and the refresh sends %s (%s)',
      (expected, storedContract, refreshedContract) => {
        // When
        const result = RegistrationHelper.shouldUpdateContractFromRefresh(
          storedContract,
          refreshedContract
        );

        // Then
        expect(result).toBe(expected);
      }
    );
  });

  describe('isTenantIdRequired', () => {
    it.each`
      identifier                    | version      | expected | description
      ${PlatformIdentifier.Opencti} | ${'6.9.0'}   | ${false} | ${'identifier never requires tenant id'}
      ${PlatformIdentifier.Openaev} | ${undefined} | ${false} | ${'missing version is treated as legacy'}
      ${PlatformIdentifier.Openaev} | ${null}      | ${false} | ${'null version is treated as legacy'}
      ${PlatformIdentifier.Openaev} | ${'2.4'}     | ${false} | ${'invalid version format does not require tenant id'}
      ${PlatformIdentifier.Openaev} | ${'2.3.9'}   | ${false} | ${'version below threshold does not require tenant id'}
      ${PlatformIdentifier.Openaev} | ${'2.4.0'}   | ${true}  | ${'version at threshold requires tenant id'}
      ${PlatformIdentifier.Openaev} | ${'2.8.12'}  | ${true}  | ${'version above threshold requires tenant id'}
    `(
      'should return $expected for $identifier at version $version ($description)',
      ({ identifier, version, expected }) => {
        const result = RegistrationHelper.isTenantIdRequired(
          identifier,
          version
        );

        expect(result).toBe(expected);
      }
    );
  });

  describe('isVerifiedRegistration', () => {
    const KEY_ID = 'key-id';

    const configuredVersions = RequiredPlatformVersions.KeyPairAuthentication;

    afterEach(() => {
      RequiredPlatformVersions.KeyPairAuthentication = configuredVersions;
    });

    const givenKeyPairAuthenticationFrom = (version: string | null) => {
      RequiredPlatformVersions.KeyPairAuthentication = {
        [PlatformIdentifier.Opencti]: version,
        [PlatformIdentifier.Openaev]: version,
        [PlatformIdentifier.Xtmone]: version,
      };
    };

    it.each`
      publicKeyId | version    | expected | description
      ${null}     | ${'7.0.0'} | ${false} | ${'a token registration, even above the version'}
      ${KEY_ID}   | ${'6.9.9'} | ${false} | ${'a keyed registration below the version'}
      ${KEY_ID}   | ${'7.0.0'} | ${true}  | ${'a keyed registration at the version'}
      ${KEY_ID}   | ${'7.2.1'} | ${true}  | ${'a keyed registration above the version'}
      ${KEY_ID}   | ${null}    | ${false} | ${'a keyed registration without a version'}
      ${KEY_ID}   | ${'7.0'}   | ${false} | ${'a keyed registration with an invalid version'}
    `(
      'should return $expected for $description',
      ({ publicKeyId, version, expected }) => {
        // Given
        givenKeyPairAuthenticationFrom('7.0.0');

        // When
        const result = RegistrationHelper.isVerifiedRegistration(
          PlatformIdentifier.Opencti,
          { public_key_id: publicKeyId, platform_version: version }
        );

        // Then
        expect(result).toBe(expected);
      }
    );

    it('should not verify a keyed registration of a product with no signing version yet', () => {
      // Given
      givenKeyPairAuthenticationFrom(null);

      // When
      const result = RegistrationHelper.isVerifiedRegistration(
        PlatformIdentifier.Openaev,
        { public_key_id: KEY_ID, platform_version: '3.261210.0' }
      );

      // Then
      expect(result).toBe(false);
    });
  });
});
