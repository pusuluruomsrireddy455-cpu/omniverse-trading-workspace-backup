import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema';
import { ExchangeAccountCreateNestedManyWithoutBotsInputSchema } from './ExchangeAccountCreateNestedManyWithoutBotsInputSchema';
import { UserCreateNestedOneWithoutBotsInputSchema } from './UserCreateNestedOneWithoutBotsInputSchema';
import { BotLogCreateNestedManyWithoutBotInputSchema } from './BotLogCreateNestedManyWithoutBotInputSchema';

export const BotCreateWithoutSmartTradesInputSchema: z.ZodType<Prisma.BotCreateWithoutSmartTradesInput> = z.object({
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
  exchangeAccount: z.lazy(() => ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema),
  additionalExchangeAccounts: z.lazy(() => ExchangeAccountCreateNestedManyWithoutBotsInputSchema).optional(),
  owner: z.lazy(() => UserCreateNestedOneWithoutBotsInputSchema),
  logs: z.lazy(() => BotLogCreateNestedManyWithoutBotInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotCreateWithoutSmartTradesInput>;

export default BotCreateWithoutSmartTradesInputSchema;
