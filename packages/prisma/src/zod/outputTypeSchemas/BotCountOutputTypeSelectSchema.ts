import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const BotCountOutputTypeSelectSchema: z.ZodType<Prisma.BotCountOutputTypeSelect> = z.object({
  smartTrades: z.boolean().optional(),
  additionalExchangeAccounts: z.boolean().optional(),
  logs: z.boolean().optional(),
}).strict();

export default BotCountOutputTypeSelectSchema;
