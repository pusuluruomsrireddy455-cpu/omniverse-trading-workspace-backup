import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountUpdateWithoutOrdersInputSchema } from './ExchangeAccountUpdateWithoutOrdersInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema } from './ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema';
import { ExchangeAccountCreateWithoutOrdersInputSchema } from './ExchangeAccountCreateWithoutOrdersInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOrdersInputSchema } from './ExchangeAccountUncheckedCreateWithoutOrdersInputSchema';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';

export const ExchangeAccountUpsertWithoutOrdersInputSchema: z.ZodType<Prisma.ExchangeAccountUpsertWithoutOrdersInput> = z.object({
  update: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema) ]),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOrdersInputSchema) ]),
  where: z.lazy(() => ExchangeAccountWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountUpsertWithoutOrdersInput>;

export default ExchangeAccountUpsertWithoutOrdersInputSchema;
