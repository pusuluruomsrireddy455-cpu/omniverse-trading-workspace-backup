import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { MarketsWhereInputSchema } from './MarketsWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const MarketsWhereUniqueInputSchema: z.ZodType<Prisma.MarketsWhereUniqueInput> = z.object({
  exchangeCode: z.string()
})
.and(z.object({
  exchangeCode: z.string().optional(),
  AND: z.union([ z.lazy(() => MarketsWhereInputSchema),z.lazy(() => MarketsWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketsWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketsWhereInputSchema),z.lazy(() => MarketsWhereInputSchema).array() ]).optional(),
  markets: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.MarketsWhereUniqueInput>;

export default MarketsWhereUniqueInputSchema;
