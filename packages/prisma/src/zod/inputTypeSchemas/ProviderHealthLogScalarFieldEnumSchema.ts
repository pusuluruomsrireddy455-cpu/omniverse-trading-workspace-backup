import { z } from 'zod';

export const ProviderHealthLogScalarFieldEnumSchema = z.enum(['id','providerId','status','circuitState','latencyMs','consecutiveFailures','errorClass','message','checkedAt']);

export default ProviderHealthLogScalarFieldEnumSchema;
