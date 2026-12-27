import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogWhereUniqueInputSchema } from './BotLogWhereUniqueInputSchema';
import { BotLogCreateWithoutBotInputSchema } from './BotLogCreateWithoutBotInputSchema';
import { BotLogUncheckedCreateWithoutBotInputSchema } from './BotLogUncheckedCreateWithoutBotInputSchema';

export const BotLogCreateOrConnectWithoutBotInputSchema: z.ZodType<Prisma.BotLogCreateOrConnectWithoutBotInput> = z.object({
  where: z.lazy(() => BotLogWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => BotLogCreateWithoutBotInputSchema),z.lazy(() => BotLogUncheckedCreateWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotLogCreateOrConnectWithoutBotInput>;

export default BotLogCreateOrConnectWithoutBotInputSchema;
