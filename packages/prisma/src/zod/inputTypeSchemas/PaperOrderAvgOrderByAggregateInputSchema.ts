import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const PaperOrderAvgOrderByAggregateInputSchema: z.ZodType<Prisma.PaperOrderAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  quantity: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  filledPrice: z.lazy(() => SortOrderSchema).optional(),
  fee: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.PaperOrderAvgOrderByAggregateInput>;

export default PaperOrderAvgOrderByAggregateInputSchema;
