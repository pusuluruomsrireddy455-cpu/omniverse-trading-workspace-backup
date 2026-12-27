import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutLogsInputSchema } from './BotCreateWithoutLogsInputSchema';
import { BotUncheckedCreateWithoutLogsInputSchema } from './BotUncheckedCreateWithoutLogsInputSchema';
import { BotCreateOrConnectWithoutLogsInputSchema } from './BotCreateOrConnectWithoutLogsInputSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';

export const BotCreateNestedOneWithoutLogsInputSchema: z.ZodType<Prisma.BotCreateNestedOneWithoutLogsInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutLogsInputSchema),z.lazy(() => BotUncheckedCreateWithoutLogsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => BotCreateOrConnectWithoutLogsInputSchema).optional(),
  connect: z.lazy(() => BotWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotCreateNestedOneWithoutLogsInput>;

export default BotCreateNestedOneWithoutLogsInputSchema;
