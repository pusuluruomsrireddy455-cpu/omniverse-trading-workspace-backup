import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const PaperAssetAvgOrderByAggregateInputSchema: z.ZodType<Prisma.PaperAssetAvgOrderByAggregateInput> = z.object({
  balance: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.PaperAssetAvgOrderByAggregateInput>;

export default PaperAssetAvgOrderByAggregateInputSchema;
