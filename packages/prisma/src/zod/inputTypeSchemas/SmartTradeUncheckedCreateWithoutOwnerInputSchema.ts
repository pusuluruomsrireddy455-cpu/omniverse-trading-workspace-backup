import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema } from './OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema';

export const SmartTradeUncheckedCreateWithoutOwnerInputSchema: z.ZodType<Prisma.SmartTradeUncheckedCreateWithoutOwnerInput> = z.object({
  id: z.number().int().optional(),
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  exchangeAccountId: z.number().int(),
  botId: z.number().int().optional().nullable(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  orders: z.lazy(() => OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedCreateWithoutOwnerInput>;

export default SmartTradeUncheckedCreateWithoutOwnerInputSchema;
