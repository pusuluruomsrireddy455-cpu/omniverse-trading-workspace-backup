import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountScalarWhereInputSchema } from './ExchangeAccountScalarWhereInputSchema';
import { ExchangeAccountUpdateManyMutationInputSchema } from './ExchangeAccountUpdateManyMutationInputSchema';
import { ExchangeAccountUncheckedUpdateManyWithoutOwnerInputSchema } from './ExchangeAccountUncheckedUpdateManyWithoutOwnerInputSchema';

export const ExchangeAccountUpdateManyWithWhereWithoutOwnerInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateManyWithWhereWithoutOwnerInput> = z.object({
  where: z.lazy(() => ExchangeAccountScalarWhereInputSchema),
  data: z.union([ z.lazy(() => ExchangeAccountUpdateManyMutationInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateManyWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateManyWithWhereWithoutOwnerInput>;

export default ExchangeAccountUpdateManyWithWhereWithoutOwnerInputSchema;
