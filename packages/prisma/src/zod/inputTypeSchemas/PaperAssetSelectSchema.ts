import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const PaperAssetSelectSchema: z.ZodType<Prisma.PaperAssetSelect> = z.object({
  currency: z.boolean().optional(),
  balance: z.boolean().optional(),
}).strict()

export default PaperAssetSelectSchema;
