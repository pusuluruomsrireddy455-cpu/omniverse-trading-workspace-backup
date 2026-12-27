import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateWithoutBotsInputSchema } from './ExchangeAccountUpdateWithoutBotsInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutBotsInputSchema } from './ExchangeAccountUncheckedUpdateWithoutBotsInputSchema';

export const ExchangeAccountUpdateWithWhereUniqueWithoutBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateWithWhereUniqueWithoutBotsInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateWithWhereUniqueWithoutBotsInput>;

export default ExchangeAccountUpdateWithWhereUniqueWithoutBotsInputSchema;
