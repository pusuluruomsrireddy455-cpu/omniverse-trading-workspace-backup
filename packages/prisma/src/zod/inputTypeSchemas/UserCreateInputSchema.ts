import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateNestedManyWithoutOwnerInputSchema } from './ExchangeAccountCreateNestedManyWithoutOwnerInputSchema';
import { SmartTradeCreateNestedManyWithoutOwnerInputSchema } from './SmartTradeCreateNestedManyWithoutOwnerInputSchema';
import { BotCreateNestedManyWithoutOwnerInputSchema } from './BotCreateNestedManyWithoutOwnerInputSchema';

export const UserCreateInputSchema: z.ZodType<Prisma.UserCreateInput> = z.object({
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountCreateNestedManyWithoutOwnerInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeCreateNestedManyWithoutOwnerInputSchema).optional(),
  bots: z.lazy(() => BotCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserCreateInput>;

export default UserCreateInputSchema;
