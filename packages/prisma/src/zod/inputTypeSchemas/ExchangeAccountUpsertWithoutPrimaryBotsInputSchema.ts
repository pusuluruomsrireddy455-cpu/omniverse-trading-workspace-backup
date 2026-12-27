import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountUpdateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUpdateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';

export const ExchangeAccountUpsertWithoutPrimaryBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUpsertWithoutPrimaryBotsInput> = z.object({
  update: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema) ]),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema) ]),
  where: z.lazy(() => ExchangeAccountWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountUpsertWithoutPrimaryBotsInput>;

export default ExchangeAccountUpsertWithoutPrimaryBotsInputSchema;
