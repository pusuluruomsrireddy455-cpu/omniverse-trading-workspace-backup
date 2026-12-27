import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderScalarWhereInputSchema } from './OrderScalarWhereInputSchema';
import { OrderUpdateManyMutationInputSchema } from './OrderUpdateManyMutationInputSchema';
import { OrderUncheckedUpdateManyWithoutSmartTradeInputSchema } from './OrderUncheckedUpdateManyWithoutSmartTradeInputSchema';

export const OrderUpdateManyWithWhereWithoutSmartTradeInputSchema: z.ZodType<Prisma.OrderUpdateManyWithWhereWithoutSmartTradeInput> = z.object({
  where: z.lazy(() => OrderScalarWhereInputSchema),
  data: z.union([ z.lazy(() => OrderUpdateManyMutationInputSchema),z.lazy(() => OrderUncheckedUpdateManyWithoutSmartTradeInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderUpdateManyWithWhereWithoutSmartTradeInput>;

export default OrderUpdateManyWithWhereWithoutSmartTradeInputSchema;
