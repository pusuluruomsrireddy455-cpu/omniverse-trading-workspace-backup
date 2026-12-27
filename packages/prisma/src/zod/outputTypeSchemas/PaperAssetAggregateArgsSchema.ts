import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetWhereInputSchema } from '../inputTypeSchemas/PaperAssetWhereInputSchema'
import { PaperAssetOrderByWithRelationInputSchema } from '../inputTypeSchemas/PaperAssetOrderByWithRelationInputSchema'
import { PaperAssetWhereUniqueInputSchema } from '../inputTypeSchemas/PaperAssetWhereUniqueInputSchema'

export const PaperAssetAggregateArgsSchema: z.ZodType<Prisma.PaperAssetAggregateArgs> = z.object({
  where: PaperAssetWhereInputSchema.optional(),
  orderBy: z.union([ PaperAssetOrderByWithRelationInputSchema.array(),PaperAssetOrderByWithRelationInputSchema ]).optional(),
  cursor: PaperAssetWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperAssetAggregateArgs>;

export default PaperAssetAggregateArgsSchema;
