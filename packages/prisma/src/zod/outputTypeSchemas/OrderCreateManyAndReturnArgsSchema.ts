import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { OrderCreateManyInputSchema } from '../inputTypeSchemas/OrderCreateManyInputSchema'

export const OrderCreateManyAndReturnArgsSchema: z.ZodType<Prisma.OrderCreateManyAndReturnArgs> = z.object({
  data: z.union([ OrderCreateManyInputSchema,OrderCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.OrderCreateManyAndReturnArgs>;

export default OrderCreateManyAndReturnArgsSchema;
