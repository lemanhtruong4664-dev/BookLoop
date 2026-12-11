import { validateEnv } from './env';
import { logger } from './lib/logger';
import { app } from './app';

let config;
try {
  config = validateEnv(process.env);
} catch (err) {
  const message =
    err instanceof Error ? err.message : 'Invalid environment configuration';
  logger.fatal({ err: message }, 'Server startup aborted due to invalid environment');
  console.error(message);
  process.exit(1);
}

app.listen(config.port, () => {
  logger.info(
    { port: config.port, corsOrigins: config.corsOrigins },
    `BookLoop server listening on http://localhost:${config.port}`
  );
});
