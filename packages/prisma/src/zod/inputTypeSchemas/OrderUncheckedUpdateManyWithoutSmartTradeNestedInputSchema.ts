import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateWithoutSmartTradeInputSchema } from './OrderCreateWithoutSmartTradeInputSchema';
import { OrderUncheckedCreateWithoutSmartTradeInputSchema } from './OrderUncheckedCreateWithoutSmartTradeInputSchema';
import { OrderCreateOrConnectWithoutSmartTradeInputSchema } from './OrderCreateOrConnectWithoutSmartTradeInputSchema';
import { OrderUpsertWithWhereUniqueWithoutSmartTradeInputSchema } from './OrderUpsertWithWhereUniqueWithoutSmartTradeInputSchema';
import { OrderCreateManySmartTradeInputEnvelopeSchema } from './OrderCreateManySmartTradeInputEnvelopeSchema';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderUpdateWithWhereUniqueWithoutSmartTradeInputSchema } from './OrderUpdateWithWhereUniqueWithoutSmartTradeInputSchema';
import { OrderUpdateManyWithWhereWithoutSmartTradeInputSchema } from './OrderUpdateManyWithWhereWithoutSmartTradeInputSchema';
import { OrderScalarWhereInputSchema } from './OrderScalarWhereInputSchema';

export const OrderUncheckedUpdateManyWithoutSmartTradeNestedInputSchema: z.ZodType<Prisma.OrderUncheckedUpdateManyWithoutSmartTradeNestedInput> = z.object({
  create: z.union([ z.lazy(() => OrderCreateWithoutSmartTradeInputSchema),z.lazy(() => OrderCreateWithoutSmartTradeInputSchema).array(),z.lazy(() => OrderUncheckedCreateWithoutSmartTradeInputSchema),z.lazy(() => OrderUncheckedCreateWithoutSmartTradeInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => OrderCreateOrConnectWithoutSmartTradeInputSchema),z.lazy(() => OrderCreateOrConnectWithoutSmartTradeInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => OrderUpsertWithWhereUniqueWithoutSmartTradeInputSchema),z.lazy(() => OrderUpsertWithWhereUniqueWithoutSmartTradeInputSchema).array() ]).optional(),
  createMany: z.lazy(() => OrderCreateManySmartTradeInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => OrderUpdateWithWhereUniqueWithoutSmartTradeInputSchema),z.lazy(() => OrderUpdateWithWhereUniqueWithoutSmartTradeInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => OrderUpdateManyWithWhereWithoutSmartTradeInputSchema),z.lazy(() => OrderUpdateManyWithWhereWithoutSmartTradeInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => OrderScalarWhereInputSchema),z.lazy(() => OrderScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.OrderUncheckedUpdateManyWithoutSmartTradeNestedInput>;

export default OrderUncheckedUpdateManyWithoutSmartTradeNestedInputSchema;
