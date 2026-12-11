import {
  buildIntegrationDocument,
  CURRENT_ORGANIZATION,
  CURRENT_USER_ID,
  defineDeletedImagesTest,
  defineMetaDescriptionCreationTests,
  defineMetaDescriptionEditionTests,
  defineProductVersionFormatTests,
  defineShortDescriptionLengthTests,
  defineSlugGenerationTests,
  DELETED_IMAGE,
  DOCUMENT_DESCRIPTION,
  DOCUMENT_NAME,
  DOCUMENT_ORGANIZATION,
  DOCUMENT_PRODUCT_VERSION,
  DOCUMENT_SHORT_DESCRIPTION,
  DOCUMENT_SLUG,
  fillIntegrationCreationFields,
  givenSolutionCategories,
  KEPT_IMAGE,
  NEW_DESCRIPTION,
  NEW_META_DESCRIPTION,
  NEW_NAME,
  NEW_SHORT_DESCRIPTION,
  NEW_SLUG,
  PRODUCT_VERSION_LABEL,
  renderServiceForm,
  REQUEST_VALIDATION_LABEL,
  ServiceFormResource,
  ServiceFormUser,
  SOLUTION_CATEGORY,
  UPLOADER,
  USE_CASE,
  VALIDATE_LABEL,
} from '@/components/service/form/ServiceForm.test-utils';
import {
  ThirdPartyIntegrationForm,
  ThirdPartyIntegrationFormValues,
} from '@/components/service/integrations/forms/ThirdPartyIntegrationForm';
import {
  DocumentStatus,
  IntegrationType,
  LicenseType,
} from '@graphql/generated';
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@graphql/generated', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphql/generated')>()),
  useUseCasesListQuery: vi.fn(),
  useOrganizationMembersForPickerQuery: vi.fn(),
  useSolutionCategoriesListQuery: vi.fn(() => ({ data: undefined })),
}));

type ExpectedValues = Partial<
  Record<keyof ThirdPartyIntegrationFormValues, unknown>
>;

const VENDOR_URL_LABEL = 'Service.Form.VendorUrlLabel';
const GITHUB_URL_LABEL = 'Service.Form.GithubUrlLabel';
const IMAGES_LABEL = 'Service.Form.ImageLabel';

const VENDOR_URL = 'https://vendor.example.com';
const NEW_VENDOR_URL = 'https://new-vendor.example.com';
const GITHUB_URL = 'https://github.com/vendor/integration';
const SCREENSHOT = new File(['image'], 'screenshot.png', { type: 'image/png' });

const fillThirdPartyCreationFields = async (user: ServiceFormUser) => {
  await fillIntegrationCreationFields(user);
  await user.type(
    screen.getByRole('textbox', { name: VENDOR_URL_LABEL }),
    NEW_VENDOR_URL
  );
};

const fillThirdPartyCreationForm = async (user: ServiceFormUser) => {
  await fillThirdPartyCreationFields(user);
  await user.upload(
    screen.getByLabelText(IMAGES_LABEL, { selector: 'input' }),
    SCREENSHOT
  );
};

const buildThirdPartyIntegration = () =>
  buildIntegrationDocument({
    __typename: 'ThirdPartyIntegration',
    vendor_url: VENDOR_URL,
    github_url: GITHUB_URL,
  });

describe('ThirdPartyIntegrationForm', () => {
  beforeEach(() => {
    givenSolutionCategories();
  });

  defineSlugGenerationTests({
    Form: ThirdPartyIntegrationForm,
    resourceName: ServiceFormResource.THIRD_PARTY_INTEGRATION,
  });

  it('should send the filled third party integration when the user creates it', async () => {
    // Given
    const image = new File(['image'], 'screenshot.png', { type: 'image/png' });
    const { user, handleSubmit } = renderServiceForm(ThirdPartyIntegrationForm);
    await fillThirdPartyCreationFields(user);
    await user.upload(
      screen.getByLabelText(IMAGES_LABEL, { selector: 'input' }),
      image
    );

    // When
    await user.click(
      screen.getByRole('button', { name: REQUEST_VALIDATION_LABEL })
    );

    // Then
    await waitFor(() =>
      expect(handleSubmit).toHaveBeenCalledWith({
        name: NEW_NAME,
        slug: NEW_SLUG,
        uploader_id: CURRENT_USER_ID,
        short_description: NEW_SHORT_DESCRIPTION,
        meta_description: NEW_META_DESCRIPTION,
        description: NEW_DESCRIPTION,
        uploader_organization_id: CURRENT_ORGANIZATION.id,
        integration_type: IntegrationType.ThirdPartyIntegration,
        use_cases: [USE_CASE.id],
        solution_categories: [SOLUTION_CATEGORY.id],
        vendor_url: NEW_VENDOR_URL,
        status: DocumentStatus.InValidation,
        logo: [],
        images: [image],
      } satisfies ExpectedValues)
    );
  });

  it('should ask for an image when the user creates a third party integration without any', async () => {
    // Given
    const { user, handleSubmit } = renderServiceForm(ThirdPartyIntegrationForm);
    await fillThirdPartyCreationFields(user);

    // When
    await user.click(
      screen.getByRole('button', { name: REQUEST_VALIDATION_LABEL })
    );

    // Then
    await waitFor(() =>
      expect(
        screen.getByLabelText(IMAGES_LABEL, { selector: 'input' })
      ).toHaveAttribute('aria-invalid', 'true')
    );
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('should save the third party integration with its links when the user edits it', async () => {
    // Given
    const { user, handleSubmit } = renderServiceForm(
      ThirdPartyIntegrationForm,
      buildThirdPartyIntegration()
    );

    // When
    await user.click(screen.getByRole('button', { name: VALIDATE_LABEL }));

    // Then
    await waitFor(() =>
      expect(handleSubmit).toHaveBeenCalledWith({
        name: DOCUMENT_NAME,
        slug: DOCUMENT_SLUG,
        uploader_id: UPLOADER.id,
        short_description: DOCUMENT_SHORT_DESCRIPTION,
        description: DOCUMENT_DESCRIPTION,
        uploader_organization_id: DOCUMENT_ORGANIZATION.id,
        integration_type: IntegrationType.ThirdPartyIntegration,
        use_cases: [USE_CASE.id],
        solution_categories: [SOLUTION_CATEGORY.id],
        license_type: LicenseType.Commercial,
        vendor_url: VENDOR_URL,
        github_url: GITHUB_URL,
        product_version: DOCUMENT_PRODUCT_VERSION,
        status: DocumentStatus.Published,
        logo: [],
        images: [DELETED_IMAGE, KEPT_IMAGE],
      } satisfies ExpectedValues)
    );
  });

  it('should save the third party integration when the user edits one stored without any image', async () => {
    // Given
    const { user, handleSubmit } = renderServiceForm(
      ThirdPartyIntegrationForm,
      buildIntegrationDocument({
        __typename: 'ThirdPartyIntegration',
        vendor_url: VENDOR_URL,
        github_url: GITHUB_URL,
        children_documents: [],
      })
    );

    // When
    await user.click(screen.getByRole('button', { name: VALIDATE_LABEL }));

    // Then
    await waitFor(() =>
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ images: [] })
      )
    );
    expect(
      screen.getByLabelText(IMAGES_LABEL, { selector: 'input' })
    ).not.toHaveAttribute('aria-invalid', 'true');
  });

  it.each([
    {
      field: 'GitHub URL',
      clearedLabel: GITHUB_URL_LABEL,
      keptLabel: PRODUCT_VERSION_LABEL,
    },
    {
      field: 'product version',
      clearedLabel: PRODUCT_VERSION_LABEL,
      keptLabel: GITHUB_URL_LABEL,
    },
  ])(
    'should flag only the $field when the user clears it but keeps the other one',
    async ({ clearedLabel, keptLabel }) => {
      // Given
      const { user, handleSubmit } = renderServiceForm(
        ThirdPartyIntegrationForm,
        buildThirdPartyIntegration()
      );
      const clearedField = screen.getByRole('textbox', { name: clearedLabel });
      await user.clear(clearedField);

      // When
      await user.click(screen.getByRole('button', { name: VALIDATE_LABEL }));

      // Then
      await waitFor(() =>
        expect(clearedField).toHaveAttribute('aria-invalid', 'true')
      );
      expect(
        screen.getByRole('textbox', { name: keptLabel })
      ).not.toHaveAttribute('aria-invalid', 'true');
      expect(handleSubmit).not.toHaveBeenCalled();
    }
  );

  it('should save the third party integration without GitHub URL and product version when the user clears both', async () => {
    // Given
    const { user, handleSubmit } = renderServiceForm(
      ThirdPartyIntegrationForm,
      buildThirdPartyIntegration()
    );
    await user.clear(screen.getByRole('textbox', { name: GITHUB_URL_LABEL }));
    await user.clear(
      screen.getByRole('textbox', { name: PRODUCT_VERSION_LABEL })
    );

    // When
    await user.click(screen.getByRole('button', { name: VALIDATE_LABEL }));

    // Then
    await waitFor(() =>
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          github_url: undefined,
          product_version: undefined,
        } satisfies ExpectedValues)
      )
    );
  });

  it('should reject a vendor URL without protocol when the user saves the third party integration', async () => {
    // Given
    const { user, handleSubmit } = renderServiceForm(
      ThirdPartyIntegrationForm,
      buildThirdPartyIntegration()
    );
    const vendorUrlField = screen.getByRole('textbox', {
      name: VENDOR_URL_LABEL,
    });
    await user.clear(vendorUrlField);
    await user.type(vendorUrlField, 'vendor.example.com');

    // When
    await user.click(screen.getByRole('button', { name: VALIDATE_LABEL }));

    // Then
    await waitFor(() =>
      expect(vendorUrlField).toHaveAttribute('aria-invalid', 'true')
    );
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  defineDeletedImagesTest({
    Form: ThirdPartyIntegrationForm,
    resourceName: ServiceFormResource.THIRD_PARTY_INTEGRATION,
    buildEditedDocument: buildThirdPartyIntegration,
  });

  defineProductVersionFormatTests({
    Form: ThirdPartyIntegrationForm,
    resourceName: ServiceFormResource.THIRD_PARTY_INTEGRATION,
    buildEditedDocument: buildThirdPartyIntegration,
  });

  defineShortDescriptionLengthTests({
    Form: ThirdPartyIntegrationForm,
    resourceName: ServiceFormResource.THIRD_PARTY_INTEGRATION,
    buildEditedDocument: buildThirdPartyIntegration,
    shortDescriptionMaxLength: 250,
  });

  defineMetaDescriptionCreationTests({
    Form: ThirdPartyIntegrationForm,
    resourceName: ServiceFormResource.THIRD_PARTY_INTEGRATION,
    fillCreationForm: fillThirdPartyCreationForm,
  });

  defineMetaDescriptionEditionTests({
    Form: ThirdPartyIntegrationForm,
    resourceName: ServiceFormResource.THIRD_PARTY_INTEGRATION,
    buildEditedDocument: buildThirdPartyIntegration,
  });
});
