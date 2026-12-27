import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotCreateWithoutLogsInputSchema } from './BotCreateWithoutLogsInputSchema';
import { BotUncheckedCreateWithoutLogsInputSchema } from './BotUncheckedCreateWithoutLogsInputSchema';

export const BotCreateOrConnectWithoutLogsInputSchema: z.ZodType<Prisma.BotCreateOrConnectWithoutLogsInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => BotCreateWithoutLogsInputSchema),z.lazy(() => BotUncheckedCreateWithoutLogsInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotCreateOrConnectWithoutLogsInput>;

export default BotCreateOrConnectWithoutLogsInputSchema;
