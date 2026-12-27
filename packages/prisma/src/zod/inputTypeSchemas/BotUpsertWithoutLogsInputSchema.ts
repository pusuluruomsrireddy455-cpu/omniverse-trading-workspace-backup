import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotUpdateWithoutLogsInputSchema } from './BotUpdateWithoutLogsInputSchema';
import { BotUncheckedUpdateWithoutLogsInputSchema } from './BotUncheckedUpdateWithoutLogsInputSchema';
import { BotCreateWithoutLogsInputSchema } from './BotCreateWithoutLogsInputSchema';
import { BotUncheckedCreateWithoutLogsInputSchema } from './BotUncheckedCreateWithoutLogsInputSchema';
import { BotWhereInputSchema } from './BotWhereInputSchema';

export const BotUpsertWithoutLogsInputSchema: z.ZodType<Prisma.BotUpsertWithoutLogsInput> = z.object({
  update: z.union([ z.lazy(() => BotUpdateWithoutLogsInputSchema),z.lazy(() => BotUncheckedUpdateWithoutLogsInputSchema) ]),
  create: z.union([ z.lazy(() => BotCreateWithoutLogsInputSchema),z.lazy(() => BotUncheckedCreateWithoutLogsInputSchema) ]),
  where: z.lazy(() => BotWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotUpsertWithoutLogsInput>;

export default BotUpsertWithoutLogsInputSchema;
