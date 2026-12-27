import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema } from './OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema';

export const SmartTradeUncheckedCreateWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeUncheckedCreateWithoutBotInput> = z.object({
  id: z.number().int().optional(),
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  exchangeAccountId: z.number().int(),
  ownerId: z.number().int(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  orders: z.lazy(() => OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedCreateWithoutBotInput>;

export default SmartTradeUncheckedCreateWithoutBotInputSchema;
