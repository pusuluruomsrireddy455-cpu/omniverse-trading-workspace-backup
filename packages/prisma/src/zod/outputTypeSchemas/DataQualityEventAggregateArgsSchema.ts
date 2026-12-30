import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventWhereInputSchema } from '../inputTypeSchemas/DataQualityEventWhereInputSchema'
import { DataQualityEventOrderByWithRelationInputSchema } from '../inputTypeSchemas/DataQualityEventOrderByWithRelationInputSchema'
import { DataQualityEventWhereUniqueInputSchema } from '../inputTypeSchemas/DataQualityEventWhereUniqueInputSchema'

export const DataQualityEventAggregateArgsSchema: z.ZodType<Prisma.DataQualityEventAggregateArgs> = z.object({
  where: DataQualityEventWhereInputSchema.optional(),
  orderBy: z.union([ DataQualityEventOrderByWithRelationInputSchema.array(),DataQualityEventOrderByWithRelationInputSchema ]).optional(),
  cursor: DataQualityEventWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.DataQualityEventAggregateArgs>;

export default DataQualityEventAggregateArgsSchema;
