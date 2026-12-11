import { ApiClient } from '../tests_files/api/client';
import { expect } from '../fixtures/baseFixtures';
import { getUserOrganizationCapabilityNames } from './capability.helper';
import { DocumentNode } from 'graphql/language';

// What an operation answers when it refuses the caller: the `@auth` directive, or the code of a guard that denied
const DENIAL_MARKERS = [
  'Not authorized',
  'MISSING_CAPABILITY_ON_ORGANIZATION',
  'FORBIDDEN_ACCESS',
];

export class TestAgent {
  private constructor(
    private userEmail: string,
    private apiClient: ApiClient
  ) {}

  static async init(email: string): Promise<TestAgent> {
    const apiClient = await ApiClient.init();
    await apiClient.login(email);

    return new TestAgent(email, apiClient);
  }

  async assertUserHasCapabilities(
    organizationName: string,
    {
      requiredCapability,
      disallowedCapabilities,
    }: { requiredCapability?: string; disallowedCapabilities?: string[] }
  ) {
    const capabilities = await getUserOrganizationCapabilityNames(
      this.userEmail,
      organizationName
    );

    if (requiredCapability) {
      expect(
        capabilities.includes(requiredCapability),
        `user ${this.userEmail} should have capability ${requiredCapability}`
      ).toBeTruthy();
    }

    if (disallowedCapabilities) {
      for (const capability of disallowedCapabilities) {
        expect(
          capabilities.includes(capability),
          `user ${this.userEmail} should not have capability ${capability}`
        ).toBeFalsy();
      }
    }
  }

  async assertIsAuthorized({
    query,
    variables,
    shouldBeAuthorized,
  }: {
    query: DocumentNode;
    variables: Record<string, unknown>;
    shouldBeAuthorized?: boolean;
  }) {
    const response = await this.apiClient.callGraphQL(query, variables);

    const responseBody = (await response.body()).toString();
    const isAuthorized = !DENIAL_MARKERS.some((marker) =>
      responseBody.includes(marker)
    );
    expect(isAuthorized).toBe(shouldBeAuthorized ?? true);
  }
}
