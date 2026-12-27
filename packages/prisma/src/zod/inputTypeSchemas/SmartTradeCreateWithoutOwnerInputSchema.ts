import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateNestedManyWithoutSmartTradeInputSchema } from './OrderCreateNestedManyWithoutSmartTradeInputSchema';
import { ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema } from './ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema';
import { BotCreateNestedOneWithoutSmartTradesInputSchema } from './BotCreateNestedOneWithoutSmartTradesInputSchema';

export const SmartTradeCreateWithoutOwnerInputSchema: z.ZodType<Prisma.SmartTradeCreateWithoutOwnerInput> = z.object({
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  orders: z.lazy(() => OrderCreateNestedManyWithoutSmartTradeInputSchema).optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema),
  bot: z.lazy(() => BotCreateNestedOneWithoutSmartTradesInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeCreateWithoutOwnerInput>;

export default SmartTradeCreateWithoutOwnerInputSchema;
