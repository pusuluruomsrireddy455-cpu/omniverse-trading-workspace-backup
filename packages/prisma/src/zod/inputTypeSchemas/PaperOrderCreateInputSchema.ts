import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const PaperOrderCreateInputSchema: z.ZodType<Prisma.PaperOrderCreateInput> = z.object({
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
}).strict() as z.ZodType<Prisma.PaperOrderCreateInput>;

export default PaperOrderCreateInputSchema;
