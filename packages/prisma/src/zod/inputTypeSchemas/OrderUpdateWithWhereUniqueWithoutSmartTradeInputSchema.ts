import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderUpdateWithoutSmartTradeInputSchema } from './OrderUpdateWithoutSmartTradeInputSchema';
import { OrderUncheckedUpdateWithoutSmartTradeInputSchema } from './OrderUncheckedUpdateWithoutSmartTradeInputSchema';

export const OrderUpdateWithWhereUniqueWithoutSmartTradeInputSchema: z.ZodType<Prisma.OrderUpdateWithWhereUniqueWithoutSmartTradeInput> = z.object({
  where: z.lazy(() => OrderWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => OrderUpdateWithoutSmartTradeInputSchema),z.lazy(() => OrderUncheckedUpdateWithoutSmartTradeInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderUpdateWithWhereUniqueWithoutSmartTradeInput>;

export default OrderUpdateWithWhereUniqueWithoutSmartTradeInputSchema;
