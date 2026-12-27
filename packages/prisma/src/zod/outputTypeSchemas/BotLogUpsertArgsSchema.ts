import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogIncludeSchema } from '../inputTypeSchemas/BotLogIncludeSchema'
import { BotLogWhereUniqueInputSchema } from '../inputTypeSchemas/BotLogWhereUniqueInputSchema'
import { BotLogCreateInputSchema } from '../inputTypeSchemas/BotLogCreateInputSchema'
import { BotLogUncheckedCreateInputSchema } from '../inputTypeSchemas/BotLogUncheckedCreateInputSchema'
import { BotLogUpdateInputSchema } from '../inputTypeSchemas/BotLogUpdateInputSchema'
import { BotLogUncheckedUpdateInputSchema } from '../inputTypeSchemas/BotLogUncheckedUpdateInputSchema'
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

export const BotLogUpsertArgsSchema: z.ZodType<Prisma.BotLogUpsertArgs> = z.object({
  select: BotLogSelectSchema.optional(),
  include: z.lazy(() => BotLogIncludeSchema).optional(),
  where: BotLogWhereUniqueInputSchema,
  create: z.union([ BotLogCreateInputSchema,BotLogUncheckedCreateInputSchema ]),
  update: z.union([ BotLogUpdateInputSchema,BotLogUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.BotLogUpsertArgs>;

export default BotLogUpsertArgsSchema;
