import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithoutExchangeAccountInputSchema } from './BotUpdateWithoutExchangeAccountInputSchema';
import { BotUncheckedUpdateWithoutExchangeAccountInputSchema } from './BotUncheckedUpdateWithoutExchangeAccountInputSchema';

export const BotUpdateWithWhereUniqueWithoutExchangeAccountInputSchema: z.ZodType<Prisma.BotUpdateWithWhereUniqueWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => BotUpdateWithoutExchangeAccountInputSchema),z.lazy(() => BotUncheckedUpdateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateWithWhereUniqueWithoutExchangeAccountInput>;

export default BotUpdateWithWhereUniqueWithoutExchangeAccountInputSchema;
