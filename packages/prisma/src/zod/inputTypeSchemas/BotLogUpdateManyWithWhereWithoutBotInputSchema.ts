import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogScalarWhereInputSchema } from './BotLogScalarWhereInputSchema';
import { BotLogUpdateManyMutationInputSchema } from './BotLogUpdateManyMutationInputSchema';
import { BotLogUncheckedUpdateManyWithoutBotInputSchema } from './BotLogUncheckedUpdateManyWithoutBotInputSchema';

export const BotLogUpdateManyWithWhereWithoutBotInputSchema: z.ZodType<Prisma.BotLogUpdateManyWithWhereWithoutBotInput> = z.object({
  where: z.lazy(() => BotLogScalarWhereInputSchema),
  data: z.union([ z.lazy(() => BotLogUpdateManyMutationInputSchema),z.lazy(() => BotLogUncheckedUpdateManyWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotLogUpdateManyWithWhereWithoutBotInput>;

export default BotLogUpdateManyWithWhereWithoutBotInputSchema;
