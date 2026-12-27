import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountScalarWhereInputSchema } from './ExchangeAccountScalarWhereInputSchema';
import { ExchangeAccountUpdateManyMutationInputSchema } from './ExchangeAccountUpdateManyMutationInputSchema';
import { ExchangeAccountUncheckedUpdateManyWithoutBotsInputSchema } from './ExchangeAccountUncheckedUpdateManyWithoutBotsInputSchema';

export const ExchangeAccountUpdateManyWithWhereWithoutBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateManyWithWhereWithoutBotsInput> = z.object({
  where: z.lazy(() => ExchangeAccountScalarWhereInputSchema),
  data: z.union([ z.lazy(() => ExchangeAccountUpdateManyMutationInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateManyWithoutBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateManyWithWhereWithoutBotsInput>;

export default ExchangeAccountUpdateManyWithWhereWithoutBotsInputSchema;
