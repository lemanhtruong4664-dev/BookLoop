import './env';
import { app } from './app';

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`BookLoop server listening on http://localhost:${PORT}`);
});
