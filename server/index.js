import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { getDb } from './db.js';
import { attachSessionMiddleware, clearSessionCookie, setSessionCookie, upsertSsoSession, verifySsoToken } from './auth.js';
import { createApiRouter } from './routes.js';

function resolveSafeReturnUrl(rawNext) {
    const fallback = config.tegohMainUrl || 'https://tegoh.id';
    if (!rawNext || typeof rawNext !== 'string') return fallback;
    try {
        const target = new URL(rawNext);
        if (!['http:', 'https:'].includes(target.protocol)) return fallback;
        const allowedBase = new URL(fallback).hostname.replace(/^(www|murid|tentor)\./i, '').toLowerCase();
        const host = target.hostname.toLowerCase();
        if (host === allowedBase || host.endsWith(`.${allowedBase}`) || host === 'localhost' || host === '127.0.0.1') {
            return target.toString();
        }
    } catch {
        return fallback;
    }
    return fallback;
}

export function createApp(db = getDb()) {
    const app = express();
    app.set('trust proxy', 1);

    app.use(express.json({ limit: '1mb' }));
    app.use(cookieParser());
    app.use(attachSessionMiddleware(db));

    // Endpoint pendaratan SSO langsung dari web utama TEGOH2: https://lab.tegoh.id/sso?token=...
    app.get('/sso', (req, res) => {
        const token = req.query?.token;
        const nextPath = typeof req.query?.next === 'string' && req.query.next.startsWith('/')
            ? req.query.next
            : '/';
        const verified = verifySsoToken(token);
        if (!verified.valid) {
            return res.redirect(`/?sso_error=${encodeURIComponent(verified.reason)}`);
        }

        const session = upsertSsoSession(db, verified.payload);
        setSessionCookie(res, session.id);
        return res.redirect(nextPath);
    });

    // Endpoint logout lintas subdomain dari web utama TEGOH2: https://lab.tegoh.id/logout?next=...
    app.get('/logout', (req, res) => {
        clearSessionCookie(res);
        return res.redirect(resolveSafeReturnUrl(req.query?.next));
    });

    app.use('/api', createApiRouter(db));

    // Sajikan audio & aset statis lokal saat production atau testing
    const publicDir = path.join(config.rootDir, 'public');
    if (fs.existsSync(publicDir)) {
        app.use(express.static(publicDir));
    }

    const distDir = path.join(config.rootDir, 'dist');
    if (fs.existsSync(distDir)) {
        app.use(express.static(distDir));
        app.get('*', (req, res, next) => {
            if (req.path.startsWith('/api/')) return next();
            return res.sendFile(path.join(distDir, 'index.html'));
        });
    }

    return app;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isDirectRun) {
    const app = createApp();
    app.listen(config.port, '127.0.0.1', () => {
        console.log(`[TEGOH Learning Lab] Server listening on http://127.0.0.1:${config.port}`);
    });
}
