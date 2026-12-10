import { PortalContext } from '@/components/me/AppPortalContext';
import {
  metaDescriptionSchema,
  optionalMetaDescriptionSchema,
  withMetaDescriptionRule,
} from '@/components/service/form/meta-description.schema';
import { ServiceFormSheetFooter } from '@/components/service/form/SheetFooter';
import { useServiceFormFields } from '@/components/service/form/UseServiceFormFields';
import { AutoForm } from '@/components/ui/auto-form';
import { FormItem } from '@/components/ui/form';
import { useTranslate } from '@/hooks/use-translate';
import {
  fileListCheck,
  optionalFileListCheck,
  transformToFileList,
} from '@/utils/documents';
import {
  isThirdPartyIntegrationResource,
  ShareableResourceType,
} from '@/utils/shareable-resources/shareable-resources.types';
import { DrawerBody } from '@filigran/design-system';
import {
  DocumentImageType,
  DocumentItemFragment,
  DocumentMetadataKeyCode,
  DocumentStatus,
  IntegrationType,
} from '@graphql/generated';
import { useContext, useMemo } from 'react';
import slugify from 'slugify';
import { z } from 'zod';

const thirdPartyIntegrationFormSchema = z.object({
  name: z.string().min(1, 'Required'),
  slug: z.string().min(1, 'Required'),
  status: z.enum(DocumentStatus).optional(),
  uploader_id: z.string().optional(),
  meta_description: metaDescriptionSchema,
  short_description: z.string().min(1, 'Required').max(250),
  description: z.string().min(1, 'Required'),
  uploader_organization_id: z.string().min(1, 'Required'),
  integration_type: z.string().min(1, 'Required'),
  use_cases: z.array(z.string()).min(1, 'Required'),
  solution_categories: z.array(z.string()).min(1, 'Required'),
  license_type: z.enum(['Free', 'Commercial']).optional(),
  vendor_url: z.url().min(1, 'Required'),
  github_url: z.url().nullish(),
  product_version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, {
      error: 'Product version must be X.Y.Z',
    })
    .nullish(),
  datasheet_url: z.url().or(z.literal('')).nullish(),
  blogpost_url: z.url().or(z.literal('')).nullish(),
  demo_url: z.url().or(z.literal('')).nullish(),
  document: z.custom<FileList>(fileListCheck).optional(), // declared for genericity but not used
  logo: z.custom<FileList>(optionalFileListCheck).optional(),
  images: z.custom<FileList>(fileListCheck).optional(),
});

export type ThirdPartyIntegrationFormValues = z.infer<
  typeof thirdPartyIntegrationFormSchema
>;

interface ThirdPartyIntegrationFormProps {
  handleSubmit: (values: ThirdPartyIntegrationFormValues) => void;
  document: DocumentItemFragment | undefined;
}

export const ThirdPartyIntegrationForm = ({
  handleSubmit,
  document,
}: ThirdPartyIntegrationFormProps) => {
  const { me } = useContext(PortalContext);

  const isCreation = !document;

  const onSubmit = (values: ThirdPartyIntegrationFormValues) => {
    if (isCreation) {
      handleSubmit({ ...values, images: images as unknown as FileList });
    } else {
      const finalImages = images.filter(
        (img) => !imagesToDelete.includes(img.id)
      );

      const finalValues = {
        ...values,
        images: finalImages as unknown as FileList,
      };
      handleSubmit(finalValues);
    }
  };

  const thirdParty =
    document && isThirdPartyIntegrationResource(document)
      ? document
      : undefined;

  const values = useMemo(
    () =>
      ({
        ...document,
        images: transformToFileList(DocumentImageType.Image, document),
        logo: transformToFileList(DocumentImageType.Logo, document),
        use_cases: document?.use_cases?.map((useCase) => useCase.id),
        solution_categories: thirdParty?.solution_categories?.map(
          (category) => category.id
        ),
        license_type: thirdParty?.license_type ?? undefined,
        uploader_id: document?.uploader?.id ?? me!.id,
        uploader_organization_id:
          (isCreation
            ? me?.selected_organization_id
            : document?.uploader_organization?.id) ?? '',
        integration_type: IntegrationType.ThirdPartyIntegration,
        github_url: thirdParty?.github_url,
        product_version: thirdParty?.product_version,
        vendor_url: thirdParty?.vendor_url,
      }) as ThirdPartyIntegrationFormValues,
    [me, document, isCreation, thirdParty]
  );
  const t = useTranslate();
  const formSchema = useMemo(() => {
    const extendedSchema = document
      ? thirdPartyIntegrationFormSchema.extend({
          meta_description: optionalMetaDescriptionSchema,
          document: z.custom<FileList>(fileListCheck).optional(),
          // An integration stored without an image can still be edited.
          images: z.custom<FileList>(optionalFileListCheck).optional(),
        })
      : thirdPartyIntegrationFormSchema;

    return withMetaDescriptionRule(
      extendedSchema,
      ShareableResourceType.OPENCTI_INTEGRATION,
      t
    ).superRefine((data, ctx) => {
      if (data.github_url && !data.product_version) {
        ctx.addIssue({
          path: [DocumentMetadataKeyCode.ProductVersion],
          code: 'custom',
          message: 'Github URL and product version must be filled together',
        });
      }

      if (!data.github_url && data.product_version) {
        ctx.addIssue({
          path: [DocumentMetadataKeyCode.GithubUrl],
          code: 'custom',
          message: 'Github URL and product version must be filled together',
        });
      }
    });
  }, [document, t]);

  const {
    meta_description,
    short_description,
    slug,
    name,
    product_version,
    vendor_url,
    github_url,
    description,
    use_cases,
    solution_categories,
    license_type,
    uploader_id,
    uploader_organization_id,
    integration_type,
    datasheet_url,
    blogpost_url,
    demo_url,
    imagesField,
    images,
    imagesToDelete,
    logo,
    status,
  } = useServiceFormFields({
    documentType: 'Third Party Integration',
    platform: 'OpenCTI',
    document,
  });

  return (
    <>
      <DrawerBody asChild>
        <AutoForm
          className="space-y-0"
          onSubmit={(values, _methods) => {
            onSubmit(values as ThirdPartyIntegrationFormValues);
          }}
          onValuesChange={(values, form) => {
            if (isCreation && values.name !== undefined) {
              const generatedSlug = slugify(values.name, {
                lower: true,
                strict: true,
              });
              const currentSlug = form.getValues('slug');
              if (currentSlug !== generatedSlug) {
                form.setValue('slug', generatedSlug, { shouldDirty: false });
              }
            }
            if (values.product_version === '') {
              form.setValue(DocumentMetadataKeyCode.ProductVersion, undefined);
            }
            if (values.github_url === '') {
              form.setValue(DocumentMetadataKeyCode.GithubUrl, undefined);
            }
          }}
          values={values}
          formSchema={formSchema}
          fieldConfig={{
            description,
            use_cases,
            solution_categories,
            license_type: {
              ...license_type,
              fieldType: 'radio',
            },
            uploader_id,
            uploader_organization_id,
            document: { fieldType: () => <FormItem hidden={true} /> },
            logo,
            images: imagesField,
            status,
            meta_description,
            short_description,
            slug,
            name,
            integration_type,
            vendor_url,
            github_url,
            product_version,
            datasheet_url,
            blogpost_url,
            demo_url,
          }}>
          <ServiceFormSheetFooter status={document?.status} />
        </AutoForm>
      </DrawerBody>
    </>
  );
};
