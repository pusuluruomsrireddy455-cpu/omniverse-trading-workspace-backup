import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogWhereInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereInputSchema'
import { ProviderHealthLogOrderByWithRelationInputSchema } from '../inputTypeSchemas/ProviderHealthLogOrderByWithRelationInputSchema'
import { ProviderHealthLogWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereUniqueInputSchema'

export const ProviderHealthLogAggregateArgsSchema: z.ZodType<Prisma.ProviderHealthLogAggregateArgs> = z.object({
  where: ProviderHealthLogWhereInputSchema.optional(),
  orderBy: z.union([ ProviderHealthLogOrderByWithRelationInputSchema.array(),ProviderHealthLogOrderByWithRelationInputSchema ]).optional(),
  cursor: ProviderHealthLogWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderHealthLogAggregateArgs>;

export default ProviderHealthLogAggregateArgsSchema;
