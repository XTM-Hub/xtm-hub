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
import {
  isIntegrationItem,
  ShareableResourceType,
} from '@/utils/shareable-resources/shareable-resources.types';
import { DrawerBody } from '@filigran/design-system';
import {
  DocumentImageType,
  DocumentItemFragment,
  DocumentStatus,
  IntegrationType,
} from '@graphql/generated';
import { useContext, useMemo } from 'react';
import slugify from 'slugify';
import { z } from 'zod';

const csvFeedFormSchema = z.object({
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
  datasheet_url: z.url().or(z.literal('')).nullish(),
  blogpost_url: z.url().or(z.literal('')).nullish(),
  demo_url: z.url().or(z.literal('')).nullish(),
  document: z.custom<FileList>(fileListCheck),
  logo: z.custom<FileList>(optionalFileListCheck).optional(),
  images: z.custom<FileList>(optionalFileListCheck),
});
export type CsvFeedFormValues = z.infer<typeof csvFeedFormSchema>;

interface CsvFeedFormProps {
  handleSubmit: (values: CsvFeedFormValues) => void;
  document: DocumentItemFragment | undefined;
}

export const CsvFeedForm = ({ handleSubmit, document }: CsvFeedFormProps) => {
  const { me } = useContext(PortalContext);

  const isCreation = !document;

  const onSubmit = (values: CsvFeedFormValues) => {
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

  const integration =
    document && isIntegrationItem(document) ? document : undefined;

  const values = useMemo(
    () =>
      ({
        ...document,
        images: transformToFileList(DocumentImageType.Image, document),
        logo: transformToFileList(DocumentImageType.Logo, document),
        use_cases: document?.use_cases?.map((label) => label.id),
        solution_categories: integration?.solution_categories?.map(
          (label) => label.id
        ),
        license_type: integration?.license_type ?? undefined,
        uploader_id: document?.uploader?.id ?? me!.id,
        uploader_organization_id:
          (isCreation
            ? me?.selected_organization_id
            : document?.uploader_organization?.id) ?? '',
        integration_type: IntegrationType.CsvFeed,
      }) as CsvFeedFormValues,
    [me, document, isCreation, integration]
  );
  const t = useTranslate();
  const formSchema = useMemo(
    () =>
      withMetaDescriptionRule(
        document
          ? csvFeedFormSchema.extend({
              meta_description: optionalMetaDescriptionSchema,
              document: z.custom<FileList>(fileListCheck).optional(),
              images: z.custom<FileList>(optionalFileListCheck).optional(),
              logo: z.custom<FileList>(optionalFileListCheck).optional(),
            })
          : csvFeedFormSchema,
        ShareableResourceType.OPENCTI_INTEGRATION,
        t
      ),
    [document, t]
  );

  const {
    meta_description,
    short_description,
    slug,
    name,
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
    documentType: 'CSV Feed',
    platform: 'OpenCTI',
    document,
  });
  const documentField = useDocumentFileField(JSON_DOCUMENT_FILE, document);

  return (
    <>
      <DrawerBody asChild>
        <AutoForm
          className="space-y-0"
          onSubmit={(values, _methods) => {
            onSubmit(values as CsvFeedFormValues);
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
            solution_categories,
            license_type: {
              ...license_type,
              fieldType: 'radio',
            },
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
            integration_type,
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
