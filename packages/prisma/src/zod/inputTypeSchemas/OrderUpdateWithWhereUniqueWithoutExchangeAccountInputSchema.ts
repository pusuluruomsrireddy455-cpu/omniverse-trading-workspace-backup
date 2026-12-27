import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderUpdateWithoutExchangeAccountInputSchema } from './OrderUpdateWithoutExchangeAccountInputSchema';
import { OrderUncheckedUpdateWithoutExchangeAccountInputSchema } from './OrderUncheckedUpdateWithoutExchangeAccountInputSchema';

export const OrderUpdateWithWhereUniqueWithoutExchangeAccountInputSchema: z.ZodType<Prisma.OrderUpdateWithWhereUniqueWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => OrderWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => OrderUpdateWithoutExchangeAccountInputSchema),z.lazy(() => OrderUncheckedUpdateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderUpdateWithWhereUniqueWithoutExchangeAccountInput>;

export default OrderUpdateWithWhereUniqueWithoutExchangeAccountInputSchema;
