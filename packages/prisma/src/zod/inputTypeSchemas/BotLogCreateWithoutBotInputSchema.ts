import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const BotLogCreateWithoutBotInputSchema: z.ZodType<Prisma.BotLogCreateWithoutBotInput> = z.object({
  action: z.string(),
  triggerEventType: z.string().optional().nullable(),
  context: z.string().optional().nullable(),
  error: z.string().optional().nullable(),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
  createdAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.BotLogCreateWithoutBotInput>;

export default BotLogCreateWithoutBotInputSchema;
