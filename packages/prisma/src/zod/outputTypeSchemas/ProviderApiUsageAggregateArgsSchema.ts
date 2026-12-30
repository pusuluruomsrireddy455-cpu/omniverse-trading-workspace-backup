import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageWhereInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereInputSchema'
import { ProviderApiUsageOrderByWithRelationInputSchema } from '../inputTypeSchemas/ProviderApiUsageOrderByWithRelationInputSchema'
import { ProviderApiUsageWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereUniqueInputSchema'

export const ProviderApiUsageAggregateArgsSchema: z.ZodType<Prisma.ProviderApiUsageAggregateArgs> = z.object({
  where: ProviderApiUsageWhereInputSchema.optional(),
  orderBy: z.union([ ProviderApiUsageOrderByWithRelationInputSchema.array(),ProviderApiUsageOrderByWithRelationInputSchema ]).optional(),
  cursor: ProviderApiUsageWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderApiUsageAggregateArgs>;

export default ProviderApiUsageAggregateArgsSchema;
