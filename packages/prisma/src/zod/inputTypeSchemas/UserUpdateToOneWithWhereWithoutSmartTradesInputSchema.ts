import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserWhereInputSchema } from './UserWhereInputSchema';
import { UserUpdateWithoutSmartTradesInputSchema } from './UserUpdateWithoutSmartTradesInputSchema';
import { UserUncheckedUpdateWithoutSmartTradesInputSchema } from './UserUncheckedUpdateWithoutSmartTradesInputSchema';

export const UserUpdateToOneWithWhereWithoutSmartTradesInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutSmartTradesInput> = z.object({
  where: z.lazy(() => UserWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => UserUpdateWithoutSmartTradesInputSchema),z.lazy(() => UserUncheckedUpdateWithoutSmartTradesInputSchema) ]),
}).strict() as z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutSmartTradesInput>;

export default UserUpdateToOneWithWhereWithoutSmartTradesInputSchema;
