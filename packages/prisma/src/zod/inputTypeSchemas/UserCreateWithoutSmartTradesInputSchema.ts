import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateNestedManyWithoutOwnerInputSchema } from './ExchangeAccountCreateNestedManyWithoutOwnerInputSchema';
import { BotCreateNestedManyWithoutOwnerInputSchema } from './BotCreateNestedManyWithoutOwnerInputSchema';

export const UserCreateWithoutSmartTradesInputSchema: z.ZodType<Prisma.UserCreateWithoutSmartTradesInput> = z.object({
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountCreateNestedManyWithoutOwnerInputSchema).optional(),
  bots: z.lazy(() => BotCreateNestedManyWithoutOwnerInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserCreateWithoutSmartTradesInput>;

export default UserCreateWithoutSmartTradesInputSchema;
