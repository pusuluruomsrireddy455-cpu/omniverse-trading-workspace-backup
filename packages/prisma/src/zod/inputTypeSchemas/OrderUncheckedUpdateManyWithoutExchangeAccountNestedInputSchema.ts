import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateWithoutExchangeAccountInputSchema } from './OrderCreateWithoutExchangeAccountInputSchema';
import { OrderUncheckedCreateWithoutExchangeAccountInputSchema } from './OrderUncheckedCreateWithoutExchangeAccountInputSchema';
import { OrderCreateOrConnectWithoutExchangeAccountInputSchema } from './OrderCreateOrConnectWithoutExchangeAccountInputSchema';
import { OrderUpsertWithWhereUniqueWithoutExchangeAccountInputSchema } from './OrderUpsertWithWhereUniqueWithoutExchangeAccountInputSchema';
import { OrderCreateManyExchangeAccountInputEnvelopeSchema } from './OrderCreateManyExchangeAccountInputEnvelopeSchema';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderUpdateWithWhereUniqueWithoutExchangeAccountInputSchema } from './OrderUpdateWithWhereUniqueWithoutExchangeAccountInputSchema';
import { OrderUpdateManyWithWhereWithoutExchangeAccountInputSchema } from './OrderUpdateManyWithWhereWithoutExchangeAccountInputSchema';
import { OrderScalarWhereInputSchema } from './OrderScalarWhereInputSchema';

export const OrderUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema: z.ZodType<Prisma.OrderUncheckedUpdateManyWithoutExchangeAccountNestedInput> = z.object({
  create: z.union([ z.lazy(() => OrderCreateWithoutExchangeAccountInputSchema),z.lazy(() => OrderCreateWithoutExchangeAccountInputSchema).array(),z.lazy(() => OrderUncheckedCreateWithoutExchangeAccountInputSchema),z.lazy(() => OrderUncheckedCreateWithoutExchangeAccountInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => OrderCreateOrConnectWithoutExchangeAccountInputSchema),z.lazy(() => OrderCreateOrConnectWithoutExchangeAccountInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => OrderUpsertWithWhereUniqueWithoutExchangeAccountInputSchema),z.lazy(() => OrderUpsertWithWhereUniqueWithoutExchangeAccountInputSchema).array() ]).optional(),
  createMany: z.lazy(() => OrderCreateManyExchangeAccountInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => OrderUpdateWithWhereUniqueWithoutExchangeAccountInputSchema),z.lazy(() => OrderUpdateWithWhereUniqueWithoutExchangeAccountInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => OrderUpdateManyWithWhereWithoutExchangeAccountInputSchema),z.lazy(() => OrderUpdateManyWithWhereWithoutExchangeAccountInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => OrderScalarWhereInputSchema),z.lazy(() => OrderScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.OrderUncheckedUpdateManyWithoutExchangeAccountNestedInput>;

export default OrderUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema;
