import { PortalContext } from '@/components/me/AppPortalContext';
import {
  metaDescriptionSchema,
  optionalMetaDescriptionSchema,
  withMetaDescriptionRule,
} from '@/components/service/form/meta-description.schema';
import { ServiceFormSheetFooter } from '@/components/service/form/SheetFooter';
import {
  JSON_DOCUMENT_FILE,
  useDocumentFileField,
} from '@/components/service/form/UseDocumentFileField';
import { useServiceFormFields } from '@/components/service/form/UseServiceFormFields';
import { AutoForm } from '@/components/ui/auto-form';
import { useTranslate } from '@/hooks/use-translate';
import {
  fileListCheck,
  optionalFileListCheck,
  transformToFileList,
} from '@/utils/documents';
import { ShareableResourceType } from '@/utils/shareable-resources/shareable-resources.types';
import { DrawerBody } from '@filigran/design-system';
import {
  DocumentImageType,
  DocumentItemFragment,
  DocumentStatus,
} from '@graphql/generated';
import { useContext, useMemo } from 'react';
import slugify from 'slugify';
import { z } from 'zod';

const customDashboardSchema = z.object({
  name: z.string().min(1, 'Required'),
  slug: z.string().min(1, 'Required'),
  status: z.enum(DocumentStatus).optional(),
  uploader_id: z.string().optional(),
  meta_description: metaDescriptionSchema,
  short_description: z.string().max(255).min(1, 'Required'),
  description: z.string().min(1, 'Required'),
  product_version: z.string().regex(/^\d+\.\d+\.\d+$/, {
    error: 'Product version must be X.Y.Z',
  }),
  uploader_organization_id: z.string().min(1, 'Required'),
  use_cases: z.array(z.string()).min(1, 'Required'),
  document: z.custom<FileList>(fileListCheck),
  logo: z.custom<FileList>(optionalFileListCheck).optional(),
  images: z.custom<FileList>(optionalFileListCheck),
});

export type CustomDashboardFormValues = z.infer<typeof customDashboardSchema>;

interface CustomDashboardFormProps {
  document: DocumentItemFragment | undefined;
  handleSubmit: (values: CustomDashboardFormValues) => void;
}

export const CustomDashboardForm = ({
  document,
  handleSubmit,
}: CustomDashboardFormProps) => {
  const { me } = useContext(PortalContext);

  const isCreation = !document;
  const onSubmit = (values: CustomDashboardFormValues) => {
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

  const values = useMemo(
    () =>
      ({
        ...document,
        images: transformToFileList(DocumentImageType.Image, document),
        logo: transformToFileList(DocumentImageType.Logo, document),
        use_cases: document?.use_cases?.map((useCase) => useCase.id),
        uploader_id: document?.uploader?.id ?? me?.id,
        uploader_organization_id:
          (isCreation
            ? me?.selected_organization_id
            : document?.uploader_organization?.id) ?? '',
      }) as CustomDashboardFormValues,
    [me, document, isCreation]
  );
  const t = useTranslate();
  const formSchema = useMemo(
    () =>
      withMetaDescriptionRule(
        document
          ? customDashboardSchema.extend({
              meta_description: optionalMetaDescriptionSchema,
              document: z.custom<FileList>(fileListCheck).optional(),
              images: z.custom<FileList>(optionalFileListCheck).optional(),
            })
          : customDashboardSchema,
        ShareableResourceType.OPENCTI_CUSTOM_DASHBOARD,
        t
      ),
    [document, t]
  );

  const {
    name,
    meta_description,
    short_description,
    slug,
    product_version,
    description,
    use_cases,
    uploader_id,
    uploader_organization_id,
    imagesField,
    images,
    imagesToDelete,
    logo,
    status,
  } = useServiceFormFields({
    documentType: 'Custom Dashboard',
    platform: 'OpenCTI',
    document,
  });
  const documentField = useDocumentFileField(JSON_DOCUMENT_FILE, document);

  return (
    <DrawerBody asChild>
      <AutoForm
        className="space-y-0"
        onSubmit={(values, _methods) => {
          onSubmit(values as CustomDashboardFormValues);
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
        }}
        values={values}
        formSchema={formSchema}
        fieldConfig={{
          description,
          use_cases,
          uploader_id,
          uploader_organization_id,
          document: documentField,
          logo,
          images: imagesField,
          status,
          meta_description,
          short_description,
          slug,
          name,
          product_version,
        }}>
        <ServiceFormSheetFooter status={document?.status} />
      </AutoForm>
    </DrawerBody>
  );
};
