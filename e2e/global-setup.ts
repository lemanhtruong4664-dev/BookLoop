import { resetE2eDb } from './helpers/db';

export default async function globalSetup(): Promise<void> {
  await resetE2eDb();
}
