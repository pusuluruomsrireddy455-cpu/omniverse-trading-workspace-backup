import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeUpdateManyMutationInputSchema } from '../inputTypeSchemas/SmartTradeUpdateManyMutationInputSchema'
import { SmartTradeUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/SmartTradeUncheckedUpdateManyInputSchema'
import { SmartTradeWhereInputSchema } from '../inputTypeSchemas/SmartTradeWhereInputSchema'

export const SmartTradeUpdateManyArgsSchema: z.ZodType<Prisma.SmartTradeUpdateManyArgs> = z.object({
  data: z.union([ SmartTradeUpdateManyMutationInputSchema,SmartTradeUncheckedUpdateManyInputSchema ]),
  where: SmartTradeWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateManyArgs>;

export default SmartTradeUpdateManyArgsSchema;
