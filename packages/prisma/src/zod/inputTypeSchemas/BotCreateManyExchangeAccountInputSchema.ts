import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const BotCreateManyExchangeAccountInputSchema: z.ZodType<Prisma.BotCreateManyExchangeAccountInput> = z.object({
  id: z.number().int().optional(),
  type: z.string(),
  name: z.string(),
  label: z.string().optional().nullable(),
  symbol: z.string(),
  enabled: z.boolean().optional(),
  logging: z.boolean().optional(),
  template: z.string(),
  timeframe: z.string().optional().nullable(),
  processing: z.boolean().optional(),
  createdAt: z.coerce.date().optional(),
  settings: z.string(),
  state: z.string().optional(),
  ownerId: z.number().int()
}).strict() as z.ZodType<Prisma.BotCreateManyExchangeAccountInput>;

export default BotCreateManyExchangeAccountInputSchema;
