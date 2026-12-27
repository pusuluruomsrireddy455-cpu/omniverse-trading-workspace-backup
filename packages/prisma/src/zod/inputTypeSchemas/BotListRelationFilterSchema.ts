import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereInputSchema } from './BotWhereInputSchema';

export const BotListRelationFilterSchema: z.ZodType<Prisma.BotListRelationFilter> = z.object({
  every: z.lazy(() => BotWhereInputSchema).optional(),
  some: z.lazy(() => BotWhereInputSchema).optional(),
  none: z.lazy(() => BotWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotListRelationFilter>;

export default BotListRelationFilterSchema;
