import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeCreateManyInputSchema } from '../inputTypeSchemas/SmartTradeCreateManyInputSchema'

export const SmartTradeCreateManyArgsSchema: z.ZodType<Prisma.SmartTradeCreateManyArgs> = z.object({
  data: z.union([ SmartTradeCreateManyInputSchema,SmartTradeCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateManyArgs>;

export default SmartTradeCreateManyArgsSchema;
