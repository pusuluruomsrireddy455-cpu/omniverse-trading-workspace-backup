import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserCreateNestedOneWithoutExchangeAccountsInputSchema } from './UserCreateNestedOneWithoutExchangeAccountsInputSchema';
import { SmartTradeCreateNestedManyWithoutExchangeAccountInputSchema } from './SmartTradeCreateNestedManyWithoutExchangeAccountInputSchema';
import { OrderCreateNestedManyWithoutExchangeAccountInputSchema } from './OrderCreateNestedManyWithoutExchangeAccountInputSchema';
import { BotCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema } from './BotCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema';

export const ExchangeAccountCreateWithoutPrimaryBotsInputSchema: z.ZodType<Prisma.ExchangeAccountCreateWithoutPrimaryBotsInput> = z.object({
  name: z.string(),
  label: z.string().optional().nullable(),
  exchangeCode: z.string(),
  apiKey: z.string(),
  secretKey: z.string(),
  password: z.string().optional().nullable(),
  isDemoAccount: z.boolean().optional(),
  isPaperAccount: z.boolean().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  expired: z.boolean().optional(),
  owner: z.lazy(() => UserCreateNestedOneWithoutExchangeAccountsInputSchema),
  smartTrades: z.lazy(() => SmartTradeCreateNestedManyWithoutExchangeAccountInputSchema).optional(),
  orders: z.lazy(() => OrderCreateNestedManyWithoutExchangeAccountInputSchema).optional(),
  bots: z.lazy(() => BotCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateWithoutPrimaryBotsInput>;

export default ExchangeAccountCreateWithoutPrimaryBotsInputSchema;
