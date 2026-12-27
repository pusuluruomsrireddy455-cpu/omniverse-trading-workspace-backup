import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema } from './SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema';
import { BotUncheckedCreateNestedManyWithoutOwnerInputSchema } from './BotUncheckedCreateNestedManyWithoutOwnerInputSchema';

export const UserUncheckedCreateWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutExchangeAccountsInput> = z.object({
  id: z.number().int().optional(),
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUncheckedCreateWithoutExchangeAccountsInput>;

export default UserUncheckedCreateWithoutExchangeAccountsInputSchema;
