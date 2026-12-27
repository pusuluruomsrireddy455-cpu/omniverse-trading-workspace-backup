import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const PaperOrderUncheckedCreateInputSchema: z.ZodType<Prisma.PaperOrderUncheckedCreateInput> = z.object({
  id: z.number().int().optional(),
  type: z.string(),
  symbol: z.string(),
  side: z.string(),
  quantity: z.number(),
  price: z.number().optional().nullable(),
  filledPrice: z.number().optional().nullable(),
  lastTradeTimestamp: z.coerce.date().optional(),
  status: z.string().optional(),
  fee: z.number().optional(),
  createdAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.PaperOrderUncheckedCreateInput>;

export default PaperOrderUncheckedCreateInputSchema;
