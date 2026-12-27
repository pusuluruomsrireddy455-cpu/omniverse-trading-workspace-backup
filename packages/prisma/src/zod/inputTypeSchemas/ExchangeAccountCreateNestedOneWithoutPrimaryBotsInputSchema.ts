import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';

export const ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema: z.ZodType<Prisma.ExchangeAccountCreateNestedOneWithoutPrimaryBotsInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema).optional(),
  connect: z.lazy(() => ExchangeAccountWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateNestedOneWithoutPrimaryBotsInput>;

export default ExchangeAccountCreateNestedOneWithoutPrimaryBotsInputSchema;
