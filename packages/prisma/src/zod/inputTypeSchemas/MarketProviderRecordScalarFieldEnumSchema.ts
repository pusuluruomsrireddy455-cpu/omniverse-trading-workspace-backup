import { z } from 'zod';

export const MarketProviderRecordScalarFieldEnumSchema = z.enum(['providerId','displayName','tier','enabled','configured','minuteQuotaLimit','dailyQuotaLimit','monthlyQuotaLimit','priority','updatedAt']);

export default MarketProviderRecordScalarFieldEnumSchema;
