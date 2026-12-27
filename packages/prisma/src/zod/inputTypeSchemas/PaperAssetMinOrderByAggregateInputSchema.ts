import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const PaperAssetMinOrderByAggregateInputSchema: z.ZodType<Prisma.PaperAssetMinOrderByAggregateInput> = z.object({
  currency: z.lazy(() => SortOrderSchema).optional(),
  balance: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.PaperAssetMinOrderByAggregateInput>;

export default PaperAssetMinOrderByAggregateInputSchema;
