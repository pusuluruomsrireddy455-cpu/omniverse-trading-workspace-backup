import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountCreateWithoutBotsInputSchema } from './ExchangeAccountCreateWithoutBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutBotsInputSchema';

export const ExchangeAccountCreateOrConnectWithoutBotsInputSchema: z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutBotsInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutBotsInput>;

export default ExchangeAccountCreateOrConnectWithoutBotsInputSchema;
