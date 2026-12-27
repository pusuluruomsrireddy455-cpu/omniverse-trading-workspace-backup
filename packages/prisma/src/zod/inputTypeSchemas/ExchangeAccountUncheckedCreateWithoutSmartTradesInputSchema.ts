import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema } from './OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema';
import { BotUncheckedCreateNestedManyWithoutExchangeAccountInputSchema } from './BotUncheckedCreateNestedManyWithoutExchangeAccountInputSchema';
import { BotUncheckedCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema';

export const ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema: z.ZodType<Prisma.ExchangeAccountUncheckedCreateWithoutSmartTradesInput> = z.object({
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
  orders: z.lazy(() => OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema).optional(),
  primaryBots: z.lazy(() => BotUncheckedCreateNestedManyWithoutExchangeAccountInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountUncheckedCreateWithoutSmartTradesInput>;

export default ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema;
