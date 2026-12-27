import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogIncludeSchema } from '../inputTypeSchemas/BotLogIncludeSchema'
import { BotLogUpdateInputSchema } from '../inputTypeSchemas/BotLogUpdateInputSchema'
import { BotLogUncheckedUpdateInputSchema } from '../inputTypeSchemas/BotLogUncheckedUpdateInputSchema'
import { BotLogWhereUniqueInputSchema } from '../inputTypeSchemas/BotLogWhereUniqueInputSchema'
import { BotArgsSchema } from "../outputTypeSchemas/BotArgsSchema"
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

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

export const BotLogUpdateArgsSchema: z.ZodType<Prisma.BotLogUpdateArgs> = z.object({
  select: BotLogSelectSchema.optional(),
  include: z.lazy(() => BotLogIncludeSchema).optional(),
  data: z.union([ BotLogUpdateInputSchema,BotLogUncheckedUpdateInputSchema ]),
  where: BotLogWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.BotLogUpdateArgs>;

export default BotLogUpdateArgsSchema;
