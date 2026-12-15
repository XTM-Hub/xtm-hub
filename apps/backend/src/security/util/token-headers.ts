// The headers machine callers send their token in. Kept apart from hashed-token.ts, which reads the configuration:
// importing a header must not load the configuration, or a test that mocks it gets the real one.
export const SYSTEM_TOKEN_HEADER = 'x-xtm-hub-token';
export const MARKETING_TOKEN_HEADER = 'x-xtm-hub-marketing-token';
