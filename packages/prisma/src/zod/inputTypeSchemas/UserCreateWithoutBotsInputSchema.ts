import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateNestedManyWithoutOwnerInputSchema } from './ExchangeAccountCreateNestedManyWithoutOwnerInputSchema';
import { SmartTradeCreateNestedManyWithoutOwnerInputSchema } from './SmartTradeCreateNestedManyWithoutOwnerInputSchema';

export const UserCreateWithoutBotsInputSchema: z.ZodType<Prisma.UserCreateWithoutBotsInput> = z.object({
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountCreateNestedManyWithoutOwnerInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserCreateWithoutBotsInput>;

export default UserCreateWithoutBotsInputSchema;
