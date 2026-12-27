import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutOwnerInputSchema } from './ExchangeAccountCreateWithoutOwnerInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOwnerInputSchema } from './ExchangeAccountUncheckedCreateWithoutOwnerInputSchema';
import { ExchangeAccountCreateOrConnectWithoutOwnerInputSchema } from './ExchangeAccountCreateOrConnectWithoutOwnerInputSchema';
import { ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInputSchema } from './ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInputSchema';
import { ExchangeAccountCreateManyOwnerInputEnvelopeSchema } from './ExchangeAccountCreateManyOwnerInputEnvelopeSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInputSchema } from './ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInputSchema';
import { ExchangeAccountUpdateManyWithWhereWithoutOwnerInputSchema } from './ExchangeAccountUpdateManyWithWhereWithoutOwnerInputSchema';
import { ExchangeAccountScalarWhereInputSchema } from './ExchangeAccountScalarWhereInputSchema';

export const ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema: z.ZodType<Prisma.ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountCreateWithoutOwnerInputSchema).array(),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOwnerInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => ExchangeAccountCreateOrConnectWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountCreateOrConnectWithoutOwnerInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUpsertWithWhereUniqueWithoutOwnerInputSchema).array() ]).optional(),
  createMany: z.lazy(() => ExchangeAccountCreateManyOwnerInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUpdateWithWhereUniqueWithoutOwnerInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => ExchangeAccountUpdateManyWithWhereWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUpdateManyWithWhereWithoutOwnerInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => ExchangeAccountScalarWhereInputSchema),z.lazy(() => ExchangeAccountScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInput>;

export default ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema;
