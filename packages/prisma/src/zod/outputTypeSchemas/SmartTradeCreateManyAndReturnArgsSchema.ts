import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeCreateManyInputSchema } from '../inputTypeSchemas/SmartTradeCreateManyInputSchema'

export const SmartTradeCreateManyAndReturnArgsSchema: z.ZodType<Prisma.SmartTradeCreateManyAndReturnArgs> = z.object({
  data: z.union([ SmartTradeCreateManyInputSchema,SmartTradeCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateManyAndReturnArgs>;

export default SmartTradeCreateManyAndReturnArgsSchema;
