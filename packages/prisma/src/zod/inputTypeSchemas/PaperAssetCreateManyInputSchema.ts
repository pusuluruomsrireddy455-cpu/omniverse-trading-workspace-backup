import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const PaperAssetCreateManyInputSchema: z.ZodType<Prisma.PaperAssetCreateManyInput> = z.object({
  currency: z.string(),
  balance: z.number()
}).strict() as z.ZodType<Prisma.PaperAssetCreateManyInput>;

export default PaperAssetCreateManyInputSchema;
