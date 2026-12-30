import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventWhereInputSchema } from '../inputTypeSchemas/DataQualityEventWhereInputSchema'
import { DataQualityEventOrderByWithAggregationInputSchema } from '../inputTypeSchemas/DataQualityEventOrderByWithAggregationInputSchema'
import { DataQualityEventScalarFieldEnumSchema } from '../inputTypeSchemas/DataQualityEventScalarFieldEnumSchema'
import { DataQualityEventScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/DataQualityEventScalarWhereWithAggregatesInputSchema'

export const DataQualityEventGroupByArgsSchema: z.ZodType<Prisma.DataQualityEventGroupByArgs> = z.object({
  where: DataQualityEventWhereInputSchema.optional(),
  orderBy: z.union([ DataQualityEventOrderByWithAggregationInputSchema.array(),DataQualityEventOrderByWithAggregationInputSchema ]).optional(),
  by: DataQualityEventScalarFieldEnumSchema.array(),
  having: DataQualityEventScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.DataQualityEventGroupByArgs>;

export default DataQualityEventGroupByArgsSchema;
