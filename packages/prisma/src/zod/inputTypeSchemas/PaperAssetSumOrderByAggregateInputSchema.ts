import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const PaperAssetSumOrderByAggregateInputSchema: z.ZodType<Prisma.PaperAssetSumOrderByAggregateInput> = z.object({
  balance: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.PaperAssetSumOrderByAggregateInput>;

export default PaperAssetSumOrderByAggregateInputSchema;
