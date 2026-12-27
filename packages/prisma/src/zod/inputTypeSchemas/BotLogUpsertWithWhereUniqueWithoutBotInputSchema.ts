import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogWhereUniqueInputSchema } from './BotLogWhereUniqueInputSchema';
import { BotLogUpdateWithoutBotInputSchema } from './BotLogUpdateWithoutBotInputSchema';
import { BotLogUncheckedUpdateWithoutBotInputSchema } from './BotLogUncheckedUpdateWithoutBotInputSchema';
import { BotLogCreateWithoutBotInputSchema } from './BotLogCreateWithoutBotInputSchema';
import { BotLogUncheckedCreateWithoutBotInputSchema } from './BotLogUncheckedCreateWithoutBotInputSchema';

export const BotLogUpsertWithWhereUniqueWithoutBotInputSchema: z.ZodType<Prisma.BotLogUpsertWithWhereUniqueWithoutBotInput> = z.object({
  where: z.lazy(() => BotLogWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => BotLogUpdateWithoutBotInputSchema),z.lazy(() => BotLogUncheckedUpdateWithoutBotInputSchema) ]),
  create: z.union([ z.lazy(() => BotLogCreateWithoutBotInputSchema),z.lazy(() => BotLogUncheckedCreateWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotLogUpsertWithWhereUniqueWithoutBotInput>;

export default BotLogUpsertWithWhereUniqueWithoutBotInputSchema;
