import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereInputSchema } from './SmartTradeWhereInputSchema';

export const SmartTradeListRelationFilterSchema: z.ZodType<Prisma.SmartTradeListRelationFilter> = z.object({
  every: z.lazy(() => SmartTradeWhereInputSchema).optional(),
  some: z.lazy(() => SmartTradeWhereInputSchema).optional(),
  none: z.lazy(() => SmartTradeWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeListRelationFilter>;

export default SmartTradeListRelationFilterSchema;
