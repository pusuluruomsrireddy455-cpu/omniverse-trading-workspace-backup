import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogWhereInputSchema } from './BotLogWhereInputSchema';

export const BotLogListRelationFilterSchema: z.ZodType<Prisma.BotLogListRelationFilter> = z.object({
  every: z.lazy(() => BotLogWhereInputSchema).optional(),
  some: z.lazy(() => BotLogWhereInputSchema).optional(),
  none: z.lazy(() => BotLogWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotLogListRelationFilter>;

export default BotLogListRelationFilterSchema;
