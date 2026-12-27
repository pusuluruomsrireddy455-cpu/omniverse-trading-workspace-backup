import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const SmartTradeCreateManyBotInputSchema: z.ZodType<Prisma.SmartTradeCreateManyBotInput> = z.object({
  id: z.number().int().optional(),
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  exchangeAccountId: z.number().int(),
  ownerId: z.number().int(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.SmartTradeCreateManyBotInput>;

export default SmartTradeCreateManyBotInputSchema;
