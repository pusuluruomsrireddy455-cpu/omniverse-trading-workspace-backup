import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema } from './SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema';
import { ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema } from './ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema';

export const BotUncheckedCreateWithoutLogsInputSchema: z.ZodType<Prisma.BotUncheckedCreateWithoutLogsInput> = z.object({
  id: z.number().int().optional(),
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
  exchangeAccountId: z.number().int(),
  ownerId: z.number().int(),
  smartTrades: z.lazy(() => SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema).optional(),
  additionalExchangeAccounts: z.lazy(() => ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotUncheckedCreateWithoutLogsInput>;

export default BotUncheckedCreateWithoutLogsInputSchema;
