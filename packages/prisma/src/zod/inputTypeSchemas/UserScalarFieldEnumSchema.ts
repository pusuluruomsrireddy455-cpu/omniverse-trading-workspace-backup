import { z } from 'zod';

export const UserScalarFieldEnumSchema = z.enum(['id','email','displayName','role']);

export default UserScalarFieldEnumSchema;
