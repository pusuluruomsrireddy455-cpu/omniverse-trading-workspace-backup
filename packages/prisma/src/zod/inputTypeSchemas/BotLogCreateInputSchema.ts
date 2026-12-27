import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateNestedOneWithoutLogsInputSchema } from './BotCreateNestedOneWithoutLogsInputSchema';

export const BotLogCreateInputSchema: z.ZodType<Prisma.BotLogCreateInput> = z.object({
  action: z.string(),
  triggerEventType: z.string().optional().nullable(),
  context: z.string().optional().nullable(),
  error: z.string().optional().nullable(),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
  createdAt: z.coerce.date().optional(),
  bot: z.lazy(() => BotCreateNestedOneWithoutLogsInputSchema)
}).strict() as z.ZodType<Prisma.BotLogCreateInput>;

export default BotLogCreateInputSchema;
