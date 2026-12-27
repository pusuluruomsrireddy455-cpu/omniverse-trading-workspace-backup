import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereInputSchema } from './SmartTradeWhereInputSchema';

export const SmartTradeScalarRelationFilterSchema: z.ZodType<Prisma.SmartTradeScalarRelationFilter> = z.object({
  is: z.lazy(() => SmartTradeWhereInputSchema).optional(),
  isNot: z.lazy(() => SmartTradeWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeScalarRelationFilter>;

export default SmartTradeScalarRelationFilterSchema;
