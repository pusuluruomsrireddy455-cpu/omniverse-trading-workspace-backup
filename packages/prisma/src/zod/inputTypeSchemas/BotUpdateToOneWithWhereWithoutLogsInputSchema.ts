import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereInputSchema } from './BotWhereInputSchema';
import { BotUpdateWithoutLogsInputSchema } from './BotUpdateWithoutLogsInputSchema';
import { BotUncheckedUpdateWithoutLogsInputSchema } from './BotUncheckedUpdateWithoutLogsInputSchema';

export const BotUpdateToOneWithWhereWithoutLogsInputSchema: z.ZodType<Prisma.BotUpdateToOneWithWhereWithoutLogsInput> = z.object({
  where: z.lazy(() => BotWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => BotUpdateWithoutLogsInputSchema),z.lazy(() => BotUncheckedUpdateWithoutLogsInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateToOneWithWhereWithoutLogsInput>;

export default BotUpdateToOneWithWhereWithoutLogsInputSchema;
