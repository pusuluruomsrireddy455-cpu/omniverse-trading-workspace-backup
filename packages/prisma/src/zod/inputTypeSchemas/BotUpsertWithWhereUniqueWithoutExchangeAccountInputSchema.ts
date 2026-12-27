import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithoutExchangeAccountInputSchema } from './BotUpdateWithoutExchangeAccountInputSchema';
import { BotUncheckedUpdateWithoutExchangeAccountInputSchema } from './BotUncheckedUpdateWithoutExchangeAccountInputSchema';
import { BotCreateWithoutExchangeAccountInputSchema } from './BotCreateWithoutExchangeAccountInputSchema';
import { BotUncheckedCreateWithoutExchangeAccountInputSchema } from './BotUncheckedCreateWithoutExchangeAccountInputSchema';

export const BotUpsertWithWhereUniqueWithoutExchangeAccountInputSchema: z.ZodType<Prisma.BotUpsertWithWhereUniqueWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => BotUpdateWithoutExchangeAccountInputSchema),z.lazy(() => BotUncheckedUpdateWithoutExchangeAccountInputSchema) ]),
  create: z.union([ z.lazy(() => BotCreateWithoutExchangeAccountInputSchema),z.lazy(() => BotUncheckedCreateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpsertWithWhereUniqueWithoutExchangeAccountInput>;

export default BotUpsertWithWhereUniqueWithoutExchangeAccountInputSchema;
