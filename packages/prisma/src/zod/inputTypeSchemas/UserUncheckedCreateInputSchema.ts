import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema } from './ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema';
import { SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema } from './SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema';
import { BotUncheckedCreateNestedManyWithoutOwnerInputSchema } from './BotUncheckedCreateNestedManyWithoutOwnerInputSchema';

export const UserUncheckedCreateInputSchema: z.ZodType<Prisma.UserUncheckedCreateInput> = z.object({
  id: z.number().int().optional(),
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUncheckedCreateInput>;

export default UserUncheckedCreateInputSchema;
