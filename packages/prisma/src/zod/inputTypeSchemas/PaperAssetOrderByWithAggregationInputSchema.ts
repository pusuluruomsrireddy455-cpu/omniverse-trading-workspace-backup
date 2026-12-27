import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { PaperAssetCountOrderByAggregateInputSchema } from './PaperAssetCountOrderByAggregateInputSchema';
import { PaperAssetAvgOrderByAggregateInputSchema } from './PaperAssetAvgOrderByAggregateInputSchema';
import { PaperAssetMaxOrderByAggregateInputSchema } from './PaperAssetMaxOrderByAggregateInputSchema';
import { PaperAssetMinOrderByAggregateInputSchema } from './PaperAssetMinOrderByAggregateInputSchema';
import { PaperAssetSumOrderByAggregateInputSchema } from './PaperAssetSumOrderByAggregateInputSchema';

export const PaperAssetOrderByWithAggregationInputSchema: z.ZodType<Prisma.PaperAssetOrderByWithAggregationInput> = z.object({
  currency: z.lazy(() => SortOrderSchema).optional(),
  balance: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => PaperAssetCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => PaperAssetAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => PaperAssetMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => PaperAssetMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => PaperAssetSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.PaperAssetOrderByWithAggregationInput>;

export default PaperAssetOrderByWithAggregationInputSchema;
