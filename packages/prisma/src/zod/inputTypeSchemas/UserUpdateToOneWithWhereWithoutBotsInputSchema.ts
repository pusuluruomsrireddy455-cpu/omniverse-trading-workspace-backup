import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserWhereInputSchema } from './UserWhereInputSchema';
import { UserUpdateWithoutBotsInputSchema } from './UserUpdateWithoutBotsInputSchema';
import { UserUncheckedUpdateWithoutBotsInputSchema } from './UserUncheckedUpdateWithoutBotsInputSchema';

export const UserUpdateToOneWithWhereWithoutBotsInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutBotsInput> = z.object({
  where: z.lazy(() => UserWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => UserUpdateWithoutBotsInputSchema),z.lazy(() => UserUncheckedUpdateWithoutBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutBotsInput>;

export default UserUpdateToOneWithWhereWithoutBotsInputSchema;
