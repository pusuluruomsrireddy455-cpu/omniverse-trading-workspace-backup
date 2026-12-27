import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogIncludeSchema } from '../inputTypeSchemas/BotLogIncludeSchema'
import { BotLogWhereInputSchema } from '../inputTypeSchemas/BotLogWhereInputSchema'
import { BotLogOrderByWithRelationInputSchema } from '../inputTypeSchemas/BotLogOrderByWithRelationInputSchema'
import { BotLogWhereUniqueInputSchema } from '../inputTypeSchemas/BotLogWhereUniqueInputSchema'
import { BotLogScalarFieldEnumSchema } from '../inputTypeSchemas/BotLogScalarFieldEnumSchema'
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

export const BotLogFindFirstOrThrowArgsSchema: z.ZodType<Prisma.BotLogFindFirstOrThrowArgs> = z.object({
  select: BotLogSelectSchema.optional(),
  include: z.lazy(() => BotLogIncludeSchema).optional(),
  where: BotLogWhereInputSchema.optional(),
  orderBy: z.union([ BotLogOrderByWithRelationInputSchema.array(),BotLogOrderByWithRelationInputSchema ]).optional(),
  cursor: BotLogWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ BotLogScalarFieldEnumSchema,BotLogScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotLogFindFirstOrThrowArgs>;

export default BotLogFindFirstOrThrowArgsSchema;
