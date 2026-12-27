import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema';

export const ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema: z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutPrimaryBotsInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutPrimaryBotsInput>;

export default ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema;
