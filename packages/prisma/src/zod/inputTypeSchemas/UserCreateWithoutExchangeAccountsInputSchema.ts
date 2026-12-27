import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateNestedManyWithoutOwnerInputSchema } from './SmartTradeCreateNestedManyWithoutOwnerInputSchema';
import { BotCreateNestedManyWithoutOwnerInputSchema } from './BotCreateNestedManyWithoutOwnerInputSchema';

export const UserCreateWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserCreateWithoutExchangeAccountsInput> = z.object({
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  smartTrades: z.lazy(() => SmartTradeCreateNestedManyWithoutOwnerInputSchema).optional(),
  bots: z.lazy(() => BotCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserCreateWithoutExchangeAccountsInput>;

export default UserCreateWithoutExchangeAccountsInputSchema;
