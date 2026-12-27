import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const MarketsCreateManyInputSchema: z.ZodType<Prisma.MarketsCreateManyInput> = z.object({
  exchangeCode: z.string(),
  markets: z.string(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.MarketsCreateManyInput>;

export default MarketsCreateManyInputSchema;
