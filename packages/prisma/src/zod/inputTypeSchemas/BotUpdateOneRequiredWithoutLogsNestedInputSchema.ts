import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutLogsInputSchema } from './BotCreateWithoutLogsInputSchema';
import { BotUncheckedCreateWithoutLogsInputSchema } from './BotUncheckedCreateWithoutLogsInputSchema';
import { BotCreateOrConnectWithoutLogsInputSchema } from './BotCreateOrConnectWithoutLogsInputSchema';
import { BotUpsertWithoutLogsInputSchema } from './BotUpsertWithoutLogsInputSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateToOneWithWhereWithoutLogsInputSchema } from './BotUpdateToOneWithWhereWithoutLogsInputSchema';
import { BotUpdateWithoutLogsInputSchema } from './BotUpdateWithoutLogsInputSchema';
import { BotUncheckedUpdateWithoutLogsInputSchema } from './BotUncheckedUpdateWithoutLogsInputSchema';

export const BotUpdateOneRequiredWithoutLogsNestedInputSchema: z.ZodType<Prisma.BotUpdateOneRequiredWithoutLogsNestedInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutLogsInputSchema),z.lazy(() => BotUncheckedCreateWithoutLogsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => BotCreateOrConnectWithoutLogsInputSchema).optional(),
  upsert: z.lazy(() => BotUpsertWithoutLogsInputSchema).optional(),
  connect: z.lazy(() => BotWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => BotUpdateToOneWithWhereWithoutLogsInputSchema),z.lazy(() => BotUpdateWithoutLogsInputSchema),z.lazy(() => BotUncheckedUpdateWithoutLogsInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.BotUpdateOneRequiredWithoutLogsNestedInput>;

export default BotUpdateOneRequiredWithoutLogsNestedInputSchema;
