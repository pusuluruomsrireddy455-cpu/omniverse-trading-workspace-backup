import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const MarketsCreateInputSchema: z.ZodType<Prisma.MarketsCreateInput> = z.object({
  exchangeCode: z.string(),
  markets: z.string(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.MarketsCreateInput>;

export default MarketsCreateInputSchema;
