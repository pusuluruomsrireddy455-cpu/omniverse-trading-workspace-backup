import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateWithoutOwnerInputSchema } from './ExchangeAccountUpdateWithoutOwnerInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutOwnerInputSchema } from './ExchangeAccountUncheckedUpdateWithoutOwnerInputSchema';
import { ExchangeAccountCreateWithoutOwnerInputSchema } from './ExchangeAccountCreateWithoutOwnerInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOwnerInputSchema } from './ExchangeAccountUncheckedCreateWithoutOwnerInputSchema';

export const ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutOwnerInputSchema) ]),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInput>;

export default ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInputSchema;
