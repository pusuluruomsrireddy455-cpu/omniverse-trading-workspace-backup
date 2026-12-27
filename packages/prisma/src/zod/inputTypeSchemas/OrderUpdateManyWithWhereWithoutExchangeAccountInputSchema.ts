import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderScalarWhereInputSchema } from './OrderScalarWhereInputSchema';
import { OrderUpdateManyMutationInputSchema } from './OrderUpdateManyMutationInputSchema';
import { OrderUncheckedUpdateManyWithoutExchangeAccountInputSchema } from './OrderUncheckedUpdateManyWithoutExchangeAccountInputSchema';

export const OrderUpdateManyWithWhereWithoutExchangeAccountInputSchema: z.ZodType<Prisma.OrderUpdateManyWithWhereWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => OrderScalarWhereInputSchema),
  data: z.union([ z.lazy(() => OrderUpdateManyMutationInputSchema),z.lazy(() => OrderUncheckedUpdateManyWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderUpdateManyWithWhereWithoutExchangeAccountInput>;

export default OrderUpdateManyWithWhereWithoutExchangeAccountInputSchema;
