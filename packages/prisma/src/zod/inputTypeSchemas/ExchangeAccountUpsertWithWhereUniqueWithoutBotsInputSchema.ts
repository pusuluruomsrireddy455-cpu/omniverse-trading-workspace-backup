import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateWithoutBotsInputSchema } from './ExchangeAccountUpdateWithoutBotsInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutBotsInputSchema } from './ExchangeAccountUncheckedUpdateWithoutBotsInputSchema';
import { ExchangeAccountCreateWithoutBotsInputSchema } from './ExchangeAccountCreateWithoutBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutBotsInputSchema';

export const ExchangeAccountUpsertWithWhereUniqueWithoutBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUpsertWithWhereUniqueWithoutBotsInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutBotsInputSchema) ]),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpsertWithWhereUniqueWithoutBotsInput>;

export default ExchangeAccountUpsertWithWhereUniqueWithoutBotsInputSchema;
