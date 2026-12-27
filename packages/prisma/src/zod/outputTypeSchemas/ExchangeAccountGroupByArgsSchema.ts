import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountWhereInputSchema } from '../inputTypeSchemas/ExchangeAccountWhereInputSchema'
import { ExchangeAccountOrderByWithAggregationInputSchema } from '../inputTypeSchemas/ExchangeAccountOrderByWithAggregationInputSchema'
import { ExchangeAccountScalarFieldEnumSchema } from '../inputTypeSchemas/ExchangeAccountScalarFieldEnumSchema'
import { ExchangeAccountScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/ExchangeAccountScalarWhereWithAggregatesInputSchema'

export const ExchangeAccountGroupByArgsSchema: z.ZodType<Prisma.ExchangeAccountGroupByArgs> = z.object({
  where: ExchangeAccountWhereInputSchema.optional(),
  orderBy: z.union([ ExchangeAccountOrderByWithAggregationInputSchema.array(),ExchangeAccountOrderByWithAggregationInputSchema ]).optional(),
  by: ExchangeAccountScalarFieldEnumSchema.array(),
  having: ExchangeAccountScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountGroupByArgs>;

export default ExchangeAccountGroupByArgsSchema;
