import { z } from 'zod';

export const ProviderApiUsageScalarFieldEnumSchema = z.enum(['id','providerId','periodType','periodKey','requestCount','cachedCount','throttledCount','errorCount','quotaLimit','updatedAt']);

export default ProviderApiUsageScalarFieldEnumSchema;
