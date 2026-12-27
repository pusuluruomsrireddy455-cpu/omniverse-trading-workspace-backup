import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeWhereInputSchema } from '../inputTypeSchemas/SmartTradeWhereInputSchema'

export const SmartTradeDeleteManyArgsSchema: z.ZodType<Prisma.SmartTradeDeleteManyArgs> = z.object({
  where: SmartTradeWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.SmartTradeDeleteManyArgs>;

export default SmartTradeDeleteManyArgsSchema;
