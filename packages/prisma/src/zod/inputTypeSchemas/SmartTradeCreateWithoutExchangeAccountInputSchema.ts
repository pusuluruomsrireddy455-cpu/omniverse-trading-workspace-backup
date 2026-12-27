import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateNestedManyWithoutSmartTradeInputSchema } from './OrderCreateNestedManyWithoutSmartTradeInputSchema';
import { BotCreateNestedOneWithoutSmartTradesInputSchema } from './BotCreateNestedOneWithoutSmartTradesInputSchema';
import { UserCreateNestedOneWithoutSmartTradesInputSchema } from './UserCreateNestedOneWithoutSmartTradesInputSchema';

export const SmartTradeCreateWithoutExchangeAccountInputSchema: z.ZodType<Prisma.SmartTradeCreateWithoutExchangeAccountInput> = z.object({
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  orders: z.lazy(() => OrderCreateNestedManyWithoutSmartTradeInputSchema).optional(),
  bot: z.lazy(() => BotCreateNestedOneWithoutSmartTradesInputSchema).optional(),
  owner: z.lazy(() => UserCreateNestedOneWithoutSmartTradesInputSchema)
}).strict() as z.ZodType<Prisma.SmartTradeCreateWithoutExchangeAccountInput>;

export default SmartTradeCreateWithoutExchangeAccountInputSchema;
