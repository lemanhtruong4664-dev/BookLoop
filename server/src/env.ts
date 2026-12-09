import path from 'node:path';
import dotenv from 'dotenv';

// Load root .env first, then allow server/.env as fallback
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
