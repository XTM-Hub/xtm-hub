import { z } from 'zod';

export const productReleaseFormSchema = z.object({
  sections: z.record(
    z.string(),
    z.object({
      description: z.string(),
      epicIds: z.array(z.string()),
    })
  ),
});

export type ProductReleaseFormValues = z.infer<typeof productReleaseFormSchema>;
