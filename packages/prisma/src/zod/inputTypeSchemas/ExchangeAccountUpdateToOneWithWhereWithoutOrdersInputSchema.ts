import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { ExchangeAccountUpdateWithoutOrdersInputSchema } from './ExchangeAccountUpdateWithoutOrdersInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema } from './ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema';

export const ExchangeAccountUpdateToOneWithWhereWithoutOrdersInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateToOneWithWhereWithoutOrdersInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => ExchangeAccountUpdateWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateToOneWithWhereWithoutOrdersInput>;

export default ExchangeAccountUpdateToOneWithWhereWithoutOrdersInputSchema;
