import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogWhereInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereInputSchema'
import { ProviderHealthLogOrderByWithAggregationInputSchema } from '../inputTypeSchemas/ProviderHealthLogOrderByWithAggregationInputSchema'
import { ProviderHealthLogScalarFieldEnumSchema } from '../inputTypeSchemas/ProviderHealthLogScalarFieldEnumSchema'
import { ProviderHealthLogScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/ProviderHealthLogScalarWhereWithAggregatesInputSchema'

export const ProviderHealthLogGroupByArgsSchema: z.ZodType<Prisma.ProviderHealthLogGroupByArgs> = z.object({
  where: ProviderHealthLogWhereInputSchema.optional(),
  orderBy: z.union([ ProviderHealthLogOrderByWithAggregationInputSchema.array(),ProviderHealthLogOrderByWithAggregationInputSchema ]).optional(),
  by: ProviderHealthLogScalarFieldEnumSchema.array(),
  having: ProviderHealthLogScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderHealthLogGroupByArgs>;

export default ProviderHealthLogGroupByArgsSchema;
