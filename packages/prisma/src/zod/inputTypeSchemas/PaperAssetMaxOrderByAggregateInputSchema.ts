import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const PaperAssetMaxOrderByAggregateInputSchema: z.ZodType<Prisma.PaperAssetMaxOrderByAggregateInput> = z.object({
  currency: z.lazy(() => SortOrderSchema).optional(),
  balance: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.PaperAssetMaxOrderByAggregateInput>;

export default PaperAssetMaxOrderByAggregateInputSchema;
