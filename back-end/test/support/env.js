// Tests sign real JWTs, so they need a secret even without a .env file.
process.env.JWT_SECRET ||= 'test-only-secret'


