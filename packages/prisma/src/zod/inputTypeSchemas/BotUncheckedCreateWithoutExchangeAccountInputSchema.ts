import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema } from './SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema';
import { ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema } from './ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema';
import { BotLogUncheckedCreateNestedManyWithoutBotInputSchema } from './BotLogUncheckedCreateNestedManyWithoutBotInputSchema';

export const BotUncheckedCreateWithoutExchangeAccountInputSchema: z.ZodType<Prisma.BotUncheckedCreateWithoutExchangeAccountInput> = z.object({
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
  ownerId: z.number().int(),
  smartTrades: z.lazy(() => SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema).optional(),
  additionalExchangeAccounts: z.lazy(() => ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema).optional(),
  logs: z.lazy(() => BotLogUncheckedCreateNestedManyWithoutBotInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotUncheckedCreateWithoutExchangeAccountInput>;

export default BotUncheckedCreateWithoutExchangeAccountInputSchema;
