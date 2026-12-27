import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const PaperAssetUncheckedCreateInputSchema: z.ZodType<Prisma.PaperAssetUncheckedCreateInput> = z.object({
  currency: z.string(),
  balance: z.number()
}).strict() as z.ZodType<Prisma.PaperAssetUncheckedCreateInput>;

export default PaperAssetUncheckedCreateInputSchema;
