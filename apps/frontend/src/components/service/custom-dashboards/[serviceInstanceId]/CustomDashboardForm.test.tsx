import { CustomDashboardForm } from '@/components/service/custom-dashboards/[serviceInstanceId]/CustomDashboardForm';
import {
  buildDocument,
  defineServiceFormTests,
  fillCustomContentCreationFields,
  JSON_FILE_FIELD,
  NEW_DESCRIPTION,
  ServiceFormResource,
  typeNewDescription,
} from '@/components/service/form/ServiceForm.test-utils';
import { describe, vi } from 'vitest';

vi.mock('@graphql/generated', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphql/generated')>()),
  useUseCasesListQuery: vi.fn(),
  useOrganizationMembersForPickerQuery: vi.fn(),
}));

describe('CustomDashboardForm', () => {
  defineServiceFormTests({
    Form: CustomDashboardForm,
    resourceName: ServiceFormResource.CUSTOM_DASHBOARD,
    fileField: JSON_FILE_FIELD,
    shortDescriptionMaxLength: 255,
    buildEditedDocument: buildDocument,
    fillCreationFields: async (user) => {
      await fillCustomContentCreationFields(user);
      await typeNewDescription(user);
    },
    creationValues: { description: NEW_DESCRIPTION },
  });
});
