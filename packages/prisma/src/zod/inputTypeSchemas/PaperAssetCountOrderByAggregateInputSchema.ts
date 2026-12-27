import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const PaperAssetCountOrderByAggregateInputSchema: z.ZodType<Prisma.PaperAssetCountOrderByAggregateInput> = z.object({
  currency: z.lazy(() => SortOrderSchema).optional(),
  balance: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.PaperAssetCountOrderByAggregateInput>;

export default PaperAssetCountOrderByAggregateInputSchema;
