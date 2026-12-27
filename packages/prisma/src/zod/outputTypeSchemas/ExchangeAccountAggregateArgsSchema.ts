import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountWhereInputSchema } from '../inputTypeSchemas/ExchangeAccountWhereInputSchema'
import { ExchangeAccountOrderByWithRelationInputSchema } from '../inputTypeSchemas/ExchangeAccountOrderByWithRelationInputSchema'
import { ExchangeAccountWhereUniqueInputSchema } from '../inputTypeSchemas/ExchangeAccountWhereUniqueInputSchema'

export const ExchangeAccountAggregateArgsSchema: z.ZodType<Prisma.ExchangeAccountAggregateArgs> = z.object({
  where: ExchangeAccountWhereInputSchema.optional(),
  orderBy: z.union([ ExchangeAccountOrderByWithRelationInputSchema.array(),ExchangeAccountOrderByWithRelationInputSchema ]).optional(),
  cursor: ExchangeAccountWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountAggregateArgs>;

export default ExchangeAccountAggregateArgsSchema;
