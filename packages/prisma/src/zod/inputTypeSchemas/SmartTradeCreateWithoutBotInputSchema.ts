import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateNestedManyWithoutSmartTradeInputSchema } from './OrderCreateNestedManyWithoutSmartTradeInputSchema';
import { ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema } from './ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema';
import { UserCreateNestedOneWithoutSmartTradesInputSchema } from './UserCreateNestedOneWithoutSmartTradesInputSchema';

export const SmartTradeCreateWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeCreateWithoutBotInput> = z.object({
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  orders: z.lazy(() => OrderCreateNestedManyWithoutSmartTradeInputSchema).optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema),
  owner: z.lazy(() => UserCreateNestedOneWithoutSmartTradesInputSchema)
}).strict() as z.ZodType<Prisma.SmartTradeCreateWithoutBotInput>;

export default SmartTradeCreateWithoutBotInputSchema;
