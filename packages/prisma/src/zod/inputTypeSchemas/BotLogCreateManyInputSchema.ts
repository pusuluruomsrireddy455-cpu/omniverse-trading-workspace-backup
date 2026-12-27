import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const BotLogCreateManyInputSchema: z.ZodType<Prisma.BotLogCreateManyInput> = z.object({
  id: z.number().int().optional(),
  action: z.string(),
  triggerEventType: z.string().optional().nullable(),
  context: z.string().optional().nullable(),
  error: z.string().optional().nullable(),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
  createdAt: z.coerce.date().optional(),
  botId: z.number().int()
}).strict() as z.ZodType<Prisma.BotLogCreateManyInput>;

export default BotLogCreateManyInputSchema;
