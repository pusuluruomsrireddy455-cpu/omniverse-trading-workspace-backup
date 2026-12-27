import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const PaperAssetCreateInputSchema: z.ZodType<Prisma.PaperAssetCreateInput> = z.object({
  currency: z.string(),
  balance: z.number()
}).strict() as z.ZodType<Prisma.PaperAssetCreateInput>;

export default PaperAssetCreateInputSchema;
