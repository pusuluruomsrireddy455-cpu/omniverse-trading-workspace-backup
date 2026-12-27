import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const MarketsUncheckedCreateInputSchema: z.ZodType<Prisma.MarketsUncheckedCreateInput> = z.object({
  exchangeCode: z.string(),
  markets: z.string(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.MarketsUncheckedCreateInput>;

export default MarketsUncheckedCreateInputSchema;
