import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageWhereInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereInputSchema'
import { ProviderApiUsageOrderByWithAggregationInputSchema } from '../inputTypeSchemas/ProviderApiUsageOrderByWithAggregationInputSchema'
import { ProviderApiUsageScalarFieldEnumSchema } from '../inputTypeSchemas/ProviderApiUsageScalarFieldEnumSchema'
import { ProviderApiUsageScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/ProviderApiUsageScalarWhereWithAggregatesInputSchema'

export const ProviderApiUsageGroupByArgsSchema: z.ZodType<Prisma.ProviderApiUsageGroupByArgs> = z.object({
  where: ProviderApiUsageWhereInputSchema.optional(),
  orderBy: z.union([ ProviderApiUsageOrderByWithAggregationInputSchema.array(),ProviderApiUsageOrderByWithAggregationInputSchema ]).optional(),
  by: ProviderApiUsageScalarFieldEnumSchema.array(),
  having: ProviderApiUsageScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderApiUsageGroupByArgs>;

export default ProviderApiUsageGroupByArgsSchema;
