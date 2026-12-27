import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithoutOwnerInputSchema } from './BotUpdateWithoutOwnerInputSchema';
import { BotUncheckedUpdateWithoutOwnerInputSchema } from './BotUncheckedUpdateWithoutOwnerInputSchema';

export const BotUpdateWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.BotUpdateWithWhereUniqueWithoutOwnerInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => BotUpdateWithoutOwnerInputSchema),z.lazy(() => BotUncheckedUpdateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateWithWhereUniqueWithoutOwnerInput>;

export default BotUpdateWithWhereUniqueWithoutOwnerInputSchema;
