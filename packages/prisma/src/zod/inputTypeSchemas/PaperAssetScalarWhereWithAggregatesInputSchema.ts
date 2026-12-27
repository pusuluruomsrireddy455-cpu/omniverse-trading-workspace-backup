import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringWithAggregatesFilterSchema } from './StringWithAggregatesFilterSchema';
import { FloatWithAggregatesFilterSchema } from './FloatWithAggregatesFilterSchema';

export const PaperAssetScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.PaperAssetScalarWhereWithAggregatesInput> = z.object({
  AND: z.union([ z.lazy(() => PaperAssetScalarWhereWithAggregatesInputSchema),z.lazy(() => PaperAssetScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  OR: z.lazy(() => PaperAssetScalarWhereWithAggregatesInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => PaperAssetScalarWhereWithAggregatesInputSchema),z.lazy(() => PaperAssetScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  currency: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  balance: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
}).strict() as z.ZodType<Prisma.PaperAssetScalarWhereWithAggregatesInput>;

export default PaperAssetScalarWhereWithAggregatesInputSchema;
