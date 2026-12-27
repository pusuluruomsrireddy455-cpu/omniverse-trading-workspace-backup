import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutExchangeAccountInputSchema } from './SmartTradeCreateWithoutExchangeAccountInputSchema';
import { SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema';
import { SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema } from './SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema';
import { SmartTradeCreateManyExchangeAccountInputEnvelopeSchema } from './SmartTradeCreateManyExchangeAccountInputEnvelopeSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';

export const SmartTradeCreateNestedManyWithoutExchangeAccountInputSchema: z.ZodType<Prisma.SmartTradeCreateNestedManyWithoutExchangeAccountInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeCreateWithoutExchangeAccountInputSchema).array(),z.lazy(() => SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema).array() ]).optional(),
  createMany: z.lazy(() => SmartTradeCreateManyExchangeAccountInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeCreateNestedManyWithoutExchangeAccountInput>;

export default SmartTradeCreateNestedManyWithoutExchangeAccountInputSchema;
