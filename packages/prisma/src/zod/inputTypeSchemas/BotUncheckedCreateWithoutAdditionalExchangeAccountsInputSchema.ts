import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema } from './SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema';
import { BotLogUncheckedCreateNestedManyWithoutBotInputSchema } from './BotLogUncheckedCreateNestedManyWithoutBotInputSchema';

export const BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotUncheckedCreateWithoutAdditionalExchangeAccountsInput> = z.object({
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
  logs: z.lazy(() => BotLogUncheckedCreateNestedManyWithoutBotInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotUncheckedCreateWithoutAdditionalExchangeAccountsInput>;

export default BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema;
