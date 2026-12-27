import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateWithoutOwnerInputSchema } from './ExchangeAccountUpdateWithoutOwnerInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutOwnerInputSchema } from './ExchangeAccountUncheckedUpdateWithoutOwnerInputSchema';

export const ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInput>;

export default ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInputSchema;
