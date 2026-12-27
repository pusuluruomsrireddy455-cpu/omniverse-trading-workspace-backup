/**
 * Strip sensitive exchange credentials before returning exchange account objects over the API.
 */
export function sanitizeExchangeAccount<
  T extends {
    apiKey?: string | null;
    secretKey?: string | null;
    password?: string | null;
  },
>(account: T): T {
  return {
    ...account,
    apiKey: account.apiKey ? "REDACTED" : "",
    secretKey: account.secretKey ? "REDACTED" : "",
    password: account.password ? "REDACTED" : null,
  };
}
