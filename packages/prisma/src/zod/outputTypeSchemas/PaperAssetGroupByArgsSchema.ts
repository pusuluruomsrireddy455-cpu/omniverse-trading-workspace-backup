import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetWhereInputSchema } from '../inputTypeSchemas/PaperAssetWhereInputSchema'
import { PaperAssetOrderByWithAggregationInputSchema } from '../inputTypeSchemas/PaperAssetOrderByWithAggregationInputSchema'
import { PaperAssetScalarFieldEnumSchema } from '../inputTypeSchemas/PaperAssetScalarFieldEnumSchema'
import { PaperAssetScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/PaperAssetScalarWhereWithAggregatesInputSchema'

export const PaperAssetGroupByArgsSchema: z.ZodType<Prisma.PaperAssetGroupByArgs> = z.object({
  where: PaperAssetWhereInputSchema.optional(),
  orderBy: z.union([ PaperAssetOrderByWithAggregationInputSchema.array(),PaperAssetOrderByWithAggregationInputSchema ]).optional(),
  by: PaperAssetScalarFieldEnumSchema.array(),
  having: PaperAssetScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperAssetGroupByArgs>;

export default PaperAssetGroupByArgsSchema;
