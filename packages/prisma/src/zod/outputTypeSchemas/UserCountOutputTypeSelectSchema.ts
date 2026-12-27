import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const UserCountOutputTypeSelectSchema: z.ZodType<Prisma.UserCountOutputTypeSelect> = z.object({
  exchangeAccounts: z.boolean().optional(),
  smartTrades: z.boolean().optional(),
  bots: z.boolean().optional(),
}).strict();

export default UserCountOutputTypeSelectSchema;
