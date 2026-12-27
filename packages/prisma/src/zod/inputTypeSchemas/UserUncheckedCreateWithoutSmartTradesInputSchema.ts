import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema } from './ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema';
import { BotUncheckedCreateNestedManyWithoutOwnerInputSchema } from './BotUncheckedCreateNestedManyWithoutOwnerInputSchema';

export const UserUncheckedCreateWithoutSmartTradesInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutSmartTradesInput> = z.object({
  id: z.number().int().optional(),
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUncheckedCreateWithoutSmartTradesInput>;

export default UserUncheckedCreateWithoutSmartTradesInputSchema;
