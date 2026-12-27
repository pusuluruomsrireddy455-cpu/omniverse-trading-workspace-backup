import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountUpdateWithoutSmartTradesInputSchema } from './ExchangeAccountUpdateWithoutSmartTradesInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema } from './ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema';
import { ExchangeAccountCreateWithoutSmartTradesInputSchema } from './ExchangeAccountCreateWithoutSmartTradesInputSchema';
import { ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema } from './ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';

export const ExchangeAccountUpsertWithoutSmartTradesInputSchema: z.ZodType<Prisma.ExchangeAccountUpsertWithoutSmartTradesInput> = z.object({
  update: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema) ]),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema) ]),
  where: z.lazy(() => ExchangeAccountWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountUpsertWithoutSmartTradesInput>;

export default ExchangeAccountUpsertWithoutSmartTradesInputSchema;
