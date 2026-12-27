import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const MarketsSelectSchema: z.ZodType<Prisma.MarketsSelect> = z.object({
  exchangeCode: z.boolean().optional(),
  markets: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export default MarketsSelectSchema;
