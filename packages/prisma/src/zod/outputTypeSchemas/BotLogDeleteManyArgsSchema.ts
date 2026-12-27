import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogWhereInputSchema } from '../inputTypeSchemas/BotLogWhereInputSchema'

export const BotLogDeleteManyArgsSchema: z.ZodType<Prisma.BotLogDeleteManyArgs> = z.object({
  where: BotLogWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotLogDeleteManyArgs>;

export default BotLogDeleteManyArgsSchema;
