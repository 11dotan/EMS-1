const REQUIRED = ['MONGO_URI', 'JWT_SECRET', 'JWT_REFRESH_SECRET'] as const;

export function validateEnv(): void {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`\n[startup] Missing required environment variables:\n  ${missing.join('\n  ')}\n`);
    console.error('Create a .env file — see .env.example for reference.\n');
    process.exit(1);
  }
}
