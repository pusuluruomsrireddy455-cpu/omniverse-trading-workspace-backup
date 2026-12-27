import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateNestedManyWithoutBotInputSchema } from './SmartTradeCreateNestedManyWithoutBotInputSchema';
import { ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema';
import { UserCreateNestedOneWithoutBotsInputSchema } from './UserCreateNestedOneWithoutBotsInputSchema';
import { BotLogCreateNestedManyWithoutBotInputSchema } from './BotLogCreateNestedManyWithoutBotInputSchema';

export const BotCreateWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotCreateWithoutAdditionalExchangeAccountsInput> = z.object({
  type: z.string(),
  name: z.string(),
  label: z.string().optional().nullable(),
  symbol: z.string(),
  enabled: z.boolean().optional(),
  logging: z.boolean().optional(),
  template: z.string(),
  timeframe: z.string().optional().nullable(),
  processing: z.boolean().optional(),
  createdAt: z.coerce.date().optional(),
  settings: z.string(),
  state: z.string().optional(),
  smartTrades: z.lazy(() => SmartTradeCreateNestedManyWithoutBotInputSchema).optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema),
  owner: z.lazy(() => UserCreateNestedOneWithoutBotsInputSchema),
  logs: z.lazy(() => BotLogCreateNestedManyWithoutBotInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotCreateWithoutAdditionalExchangeAccountsInput>;

export default BotCreateWithoutAdditionalExchangeAccountsInputSchema;
