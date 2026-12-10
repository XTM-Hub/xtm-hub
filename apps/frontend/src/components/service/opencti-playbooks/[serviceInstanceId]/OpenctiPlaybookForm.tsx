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

export const descriptionValue =
  '### Overview\n\n' +
  'What it does and the use case it addresses\n\n' +
  '### Dependencies\n\n' +
  'Connectors, labels, markings, or entities required\n\n' +
  '### How to use it\n\n' +
  'How to set it up and what to verify after importing\n\n' +
  '### Expected outcome\n\n' +
  "What to look for to confirm it's working\n\n" +
  '### Additional detail\n\n' +
  'Optional\n';

const openCTIPlaybookFormSchema = z.object({
  name: z.string().min(1, 'Required'),
  slug: z.string().min(1, 'Required'),
  status: z.enum(DocumentStatus).optional(),
  uploader_id: z.string().optional(),
  meta_description: metaDescriptionSchema,
  short_description: z.string().min(1, 'Required').max(250),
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
export type OpenCTIPlaybookFormValues = z.infer<
  typeof openCTIPlaybookFormSchema
>;

export interface OpenCTIPlaybookFormProps {
  handleSubmit: (values: OpenCTIPlaybookFormValues) => void;
  document?: DocumentItemFragment;
}

export const OpenctiPlaybookForm = ({
  handleSubmit,
  document,
}: OpenCTIPlaybookFormProps) => {
  const { me } = useContext(PortalContext);

  const isCreation = !document;
  const onSubmit = (values: OpenCTIPlaybookFormValues) => {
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
        description: document?.description ?? descriptionValue,
        images: transformToFileList(DocumentImageType.Image, document),
        logo: transformToFileList(DocumentImageType.Logo, document),
        use_cases: document?.use_cases?.map((useCase) => useCase.id),
        uploader_id: document?.uploader?.id ?? me?.id,
        uploader_organization_id:
          (isCreation
            ? me?.selected_organization_id
            : document?.uploader_organization?.id) ?? '',
      }) as OpenCTIPlaybookFormValues,
    [me, document, isCreation]
  );
  const t = useTranslate();
  const formSchema = useMemo(
    () =>
      withMetaDescriptionRule(
        document
          ? openCTIPlaybookFormSchema.extend({
              meta_description: optionalMetaDescriptionSchema,
              document: z.custom<FileList>(fileListCheck).optional(),
              images: z.custom<FileList>(optionalFileListCheck).optional(),
            })
          : openCTIPlaybookFormSchema,
        ShareableResourceType.OPENCTI_PLAYBOOK,
        t
      ),
    [document, t]
  );

  const {
    slug,
    name,
    meta_description,
    short_description,
    product_version,
    description,
    uploader_organization_id,
    uploader_id,
    use_cases,
    imagesField,
    images,
    imagesToDelete,
    logo,
    status,
  } = useServiceFormFields({
    documentType: 'Playbook',
    platform: 'OpenCTI',
    document,
  });
  const documentField = useDocumentFileField(JSON_DOCUMENT_FILE, document);

  return (
    <DrawerBody asChild>
      <AutoForm
        className="space-y-0"
        onSubmit={(values, _methods) => {
          onSubmit(values as OpenCTIPlaybookFormValues);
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
