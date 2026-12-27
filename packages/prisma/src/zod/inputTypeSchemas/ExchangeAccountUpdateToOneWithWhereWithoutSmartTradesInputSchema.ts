import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { ExchangeAccountUpdateWithoutSmartTradesInputSchema } from './ExchangeAccountUpdateWithoutSmartTradesInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema } from './ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema';

export const ExchangeAccountUpdateToOneWithWhereWithoutSmartTradesInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateToOneWithWhereWithoutSmartTradesInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateToOneWithWhereWithoutSmartTradesInput>;

export default ExchangeAccountUpdateToOneWithWhereWithoutSmartTradesInputSchema;
