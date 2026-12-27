import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const ExchangeAccountCountOutputTypeSelectSchema: z.ZodType<Prisma.ExchangeAccountCountOutputTypeSelect> = z.object({
  smartTrades: z.boolean().optional(),
  orders: z.boolean().optional(),
  primaryBots: z.boolean().optional(),
  bots: z.boolean().optional(),
}).strict();

export default ExchangeAccountCountOutputTypeSelectSchema;
