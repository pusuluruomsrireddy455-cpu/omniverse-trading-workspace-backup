import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutBotsInputSchema } from './ExchangeAccountCreateWithoutBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutBotsInputSchema';
import { ExchangeAccountCreateOrConnectWithoutBotsInputSchema } from './ExchangeAccountCreateOrConnectWithoutBotsInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';

export const ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUncheckedCreateNestedManyWithoutBotsInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountCreateWithoutBotsInputSchema).array(),z.lazy(() => ExchangeAccountUncheckedCreateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutBotsInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => ExchangeAccountCreateOrConnectWithoutBotsInputSchema),z.lazy(() => ExchangeAccountCreateOrConnectWithoutBotsInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountUncheckedCreateNestedManyWithoutBotsInput>;

export default ExchangeAccountUncheckedCreateNestedManyWithoutBotsInputSchema;
