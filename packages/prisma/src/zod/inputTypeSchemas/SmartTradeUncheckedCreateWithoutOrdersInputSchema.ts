import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const SmartTradeUncheckedCreateWithoutOrdersInputSchema: z.ZodType<Prisma.SmartTradeUncheckedCreateWithoutOrdersInput> = z.object({
  id: z.number().int().optional(),
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  exchangeAccountId: z.number().int(),
  botId: z.number().int().optional().nullable(),
  ownerId: z.number().int(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedCreateWithoutOrdersInput>;

export default SmartTradeUncheckedCreateWithoutOrdersInputSchema;
