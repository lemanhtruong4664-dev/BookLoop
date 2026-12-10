import { validateJwtSecret } from './env';
import { app } from './app';

validateJwtSecret(process.env.JWT_SECRET);

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`BookLoop server listening on http://localhost:${PORT}`);
});
