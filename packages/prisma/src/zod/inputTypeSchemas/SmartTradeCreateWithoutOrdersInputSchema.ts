import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema } from './ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema';
import { BotCreateNestedOneWithoutSmartTradesInputSchema } from './BotCreateNestedOneWithoutSmartTradesInputSchema';
import { UserCreateNestedOneWithoutSmartTradesInputSchema } from './UserCreateNestedOneWithoutSmartTradesInputSchema';

export const SmartTradeCreateWithoutOrdersInputSchema: z.ZodType<Prisma.SmartTradeCreateWithoutOrdersInput> = z.object({
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().optional().nullable(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema),
  bot: z.lazy(() => BotCreateNestedOneWithoutSmartTradesInputSchema).optional(),
  owner: z.lazy(() => UserCreateNestedOneWithoutSmartTradesInputSchema)
}).strict() as z.ZodType<Prisma.SmartTradeCreateWithoutOrdersInput>;

export default SmartTradeCreateWithoutOrdersInputSchema;
