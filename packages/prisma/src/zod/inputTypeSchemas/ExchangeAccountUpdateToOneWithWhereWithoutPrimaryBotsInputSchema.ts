import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { ExchangeAccountUpdateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUpdateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema';

export const ExchangeAccountUpdateToOneWithWhereWithoutPrimaryBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateToOneWithWhereWithoutPrimaryBotsInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateToOneWithWhereWithoutPrimaryBotsInput>;

export default ExchangeAccountUpdateToOneWithWhereWithoutPrimaryBotsInputSchema;
