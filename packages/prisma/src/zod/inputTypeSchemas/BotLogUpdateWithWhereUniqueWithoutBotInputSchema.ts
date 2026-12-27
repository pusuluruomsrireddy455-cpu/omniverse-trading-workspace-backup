import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogWhereUniqueInputSchema } from './BotLogWhereUniqueInputSchema';
import { BotLogUpdateWithoutBotInputSchema } from './BotLogUpdateWithoutBotInputSchema';
import { BotLogUncheckedUpdateWithoutBotInputSchema } from './BotLogUncheckedUpdateWithoutBotInputSchema';

export const BotLogUpdateWithWhereUniqueWithoutBotInputSchema: z.ZodType<Prisma.BotLogUpdateWithWhereUniqueWithoutBotInput> = z.object({
  where: z.lazy(() => BotLogWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => BotLogUpdateWithoutBotInputSchema),z.lazy(() => BotLogUncheckedUpdateWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotLogUpdateWithWhereUniqueWithoutBotInput>;

export default BotLogUpdateWithWhereUniqueWithoutBotInputSchema;
