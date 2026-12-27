import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeUncheckedCreateNestedManyWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedCreateNestedManyWithoutExchangeAccountInputSchema';
import { OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema } from './OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema';
import { BotUncheckedCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema';

export const ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUncheckedCreateWithoutPrimaryBotsInput> = z.object({
  id: z.number().int().optional(),
  name: z.string(),
  label: z.string().optional().nullable(),
  exchangeCode: z.string(),
  apiKey: z.string(),
  secretKey: z.string(),
  password: z.string().optional().nullable(),
  isDemoAccount: z.boolean().optional(),
  isPaperAccount: z.boolean().optional(),
  ownerId: z.number().int(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  expired: z.boolean().optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedCreateNestedManyWithoutExchangeAccountInputSchema).optional(),
  orders: z.lazy(() => OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountUncheckedCreateWithoutPrimaryBotsInput>;

export default ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema;
