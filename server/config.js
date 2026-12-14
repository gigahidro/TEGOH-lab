import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(rootDir, '.env') });

export const config = {
    rootDir,
    port: Number(process.env.PORT || 3100),
    nodeEnv: process.env.NODE_ENV || 'development',
    appUrl: process.env.APP_URL || 'http://localhost:3100',
    dbPath: path.resolve(rootDir, process.env.DB_PATH || './data/learning_lab.db'),
    ssoSecret: process.env.LEARNING_LAB_SSO_SECRET || 'dev-shared-sso-secret-change-in-production',
    cookieSecret: process.env.SESSION_COOKIE_SECRET || 'dev-cookie-secret-change-in-production',
    demoTutorCode: process.env.DEMO_TUTOR_CODE || 'GURU-TP-2026',
    tegohMainUrl: process.env.TEGOH_MAIN_URL || 'https://tegoh.id',
};
