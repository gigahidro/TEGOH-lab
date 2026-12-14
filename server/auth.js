import crypto from 'node:crypto';
import { config } from './config.js';

export function base64UrlEncode(input) {
    const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
    return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecode(str) {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
    return Buffer.from(b64, 'base64');
}

export function signHmac(data, secret) {
    return base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());
}

export function timingSafeEqualStr(a, b) {
    const bufA = Buffer.from(String(a), 'utf8');
    const bufB = Buffer.from(String(b), 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Buat SSO token (berguna untuk testing & integrasi antar layanan).
 */
export function createSsoToken(payload, secret = config.ssoSecret) {
    const encoded = base64UrlEncode(JSON.stringify(payload));
    const sig = signHmac(encoded, secret);
    return `${encoded}.${sig}`;
}

/**
 * Verifikasi token SSO bertanda tangan HMAC-SHA256 dari TEGOH2.
 */
export function verifySsoToken(token, secret = config.ssoSecret) {
    if (!token || typeof token !== 'string' || !token.includes('.')) {
        return { valid: false, reason: 'Format token tidak valid.' };
    }
    const parts = token.split('.');
    if (parts.length !== 2) {
        return { valid: false, reason: 'Struktur token tidak valid.' };
    }
    const [encodedPayload, signature] = parts;
    const expectedSig = signHmac(encodedPayload, secret);
    if (!timingSafeEqualStr(signature, expectedSig)) {
        return { valid: false, reason: 'Tanda tangan token tidak cocok.' };
    }

    let payload;
    try {
        payload = JSON.parse(base64UrlDecode(encodedPayload).toString('utf8'));
    } catch {
        return { valid: false, reason: 'Payload token rusak.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || Number(payload.exp) < nowSec) {
        return { valid: false, reason: 'Token SSO sudah kedaluwarsa.' };
    }
    if (!payload.user_id || !payload.name) {
        return { valid: false, reason: 'Identitas pengguna pada token tidak lengkap.' };
    }

    const allowedRoles = new Set(['STUDENT', 'TUTOR', 'ADMIN']);
    const role = allowedRoles.has(String(payload.role || '').toUpperCase())
        ? String(payload.role).toUpperCase()
        : 'STUDENT';

    return {
        valid: true,
        payload: {
            user_id: String(payload.user_id),
            name: String(payload.name).slice(0, 120),
            role,
            grade: String(payload.grade || 'X SMA').slice(0, 60),
        },
    };
}

export function signSessionCookie(sessionId, secret = config.cookieSecret) {
    const sig = signHmac(sessionId, secret);
    return `${sessionId}.${sig}`;
}

export function verifySessionCookie(cookieVal, secret = config.cookieSecret) {
    if (!cookieVal || typeof cookieVal !== 'string' || !cookieVal.includes('.')) {
        return null;
    }
    const [sessionId, sig] = cookieVal.split('.');
    if (!sessionId || !sig) return null;
    const expected = signHmac(sessionId, secret);
    if (!timingSafeEqualStr(sig, expected)) return null;
    return sessionId;
}

export function setSessionCookie(res, sessionId) {
    const signed = signSessionCookie(sessionId);
    res.cookie('lab_session', signed, {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.nodeEnv === 'production',
        maxAge: 1000 * 60 * 60 * 24 * 14, // 14 hari
        path: '/',
    });
}

export function clearSessionCookie(res) {
    res.clearCookie('lab_session', { path: '/' });
}

export function upsertSsoSession(db, payload) {
    const { user_id, name, role, grade } = payload;
    const existing = db.prepare('SELECT * FROM sessions WHERE tegoh_user_id = ?').get(user_id);

    let sessionId;
    if (existing) {
        sessionId = existing.id;
        db.prepare(`
            UPDATE sessions
            SET alias = ?, class_name = ?, role = ?, auth_source = 'tegoh_sso', last_seen_at = datetime('now')
            WHERE id = ?
        `).run(name, grade, role, sessionId);
    } else {
        sessionId = crypto.randomUUID();
        db.prepare(`
            INSERT INTO sessions (id, tegoh_user_id, alias, class_name, role, auth_source)
            VALUES (?, ?, ?, ?, ?, 'tegoh_sso')
        `).run(sessionId, user_id, name, grade, role);
    }
    return db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
}

export function attachSessionMiddleware(db) {
    return (req, _res, next) => {
        const raw = req.cookies?.lab_session;
        const sessionId = verifySessionCookie(raw);
        if (!sessionId) {
            req.labSession = null;
            return next();
        }
        const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
        if (!session) {
            req.labSession = null;
            return next();
        }
        db.prepare("UPDATE sessions SET last_seen_at = datetime('now') WHERE id = ?").run(session.id);
        req.labSession = session;
        return next();
    };
}

export function requireSession(req, res, next) {
    if (!req.labSession) {
        return res.status(401).json({
            success: false,
            message: 'Sesi belum aktif. Silakan masuk terlebih dahulu.',
        });
    }
    return next();
}

export function requireTutor(req, res, next) {
    if (!req.labSession) {
        return res.status(401).json({
            success: false,
            message: 'Sesi belum aktif.',
        });
    }
    if (!['TUTOR', 'ADMIN'].includes(req.labSession.role)) {
        return res.status(403).json({
            success: false,
            message: 'Halaman ini khusus Guru/Tentor atau Penguji mode Guru.',
        });
    }
    return next();
}
