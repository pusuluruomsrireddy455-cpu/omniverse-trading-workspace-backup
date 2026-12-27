import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotArgsSchema } from "../outputTypeSchemas/BotArgsSchema"

export const BotLogSelectSchema: z.ZodType<Prisma.BotLogSelect> = z.object({
  id: z.boolean().optional(),
  action: z.boolean().optional(),
  triggerEventType: z.boolean().optional(),
  context: z.boolean().optional(),
  error: z.boolean().optional(),
  startedAt: z.boolean().optional(),
  endedAt: z.boolean().optional(),
  createdAt: z.boolean().optional(),
  botId: z.boolean().optional(),
  bot: z.union([z.boolean(),z.lazy(() => BotArgsSchema)]).optional(),
}).strict()

export default BotLogSelectSchema;
