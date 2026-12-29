import { z } from 'zod';

export const ProductReleaseTitleMaxLength = 160;

export const ProductReleaseDescriptionMaxLength = 60_000;

export const productReleaseFormSchema = z.object({
  title: z.string().max(ProductReleaseTitleMaxLength),
  description: z.string().max(ProductReleaseDescriptionMaxLength),
  sections: z.record(
    z.string(),
    z.object({
      description: z.string(),
      epicIds: z.array(z.string()),
    })
  ),
});

export type ProductReleaseFormValues = z.infer<typeof productReleaseFormSchema>;
