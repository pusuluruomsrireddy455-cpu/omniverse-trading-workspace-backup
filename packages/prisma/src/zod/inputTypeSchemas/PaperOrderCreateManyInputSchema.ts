import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const PaperOrderCreateManyInputSchema: z.ZodType<Prisma.PaperOrderCreateManyInput> = z.object({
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
}).strict() as z.ZodType<Prisma.PaperOrderCreateManyInput>;

export default PaperOrderCreateManyInputSchema;
