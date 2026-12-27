import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema } from './ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema';
import { SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema } from './SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema';

export const UserUncheckedCreateWithoutBotsInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutBotsInput> = z.object({
  id: z.number().int().optional(),
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUncheckedCreateWithoutBotsInput>;

export default UserUncheckedCreateWithoutBotsInputSchema;
