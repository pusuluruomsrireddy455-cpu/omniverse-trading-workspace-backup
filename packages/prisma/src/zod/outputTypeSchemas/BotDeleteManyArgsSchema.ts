import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotWhereInputSchema } from '../inputTypeSchemas/BotWhereInputSchema'

export const BotDeleteManyArgsSchema: z.ZodType<Prisma.BotDeleteManyArgs> = z.object({
  where: BotWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotDeleteManyArgs>;

export default BotDeleteManyArgsSchema;
