import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createDatabase } from '../server/db.js';
import { createApp } from '../server/index.js';
import { createSsoToken } from '../server/auth.js';
import { config } from '../server/config.js';

function startTestServer() {
    const db = createDatabase(':memory:');
    const app = createApp(db);
    return new Promise((resolve) => {
        const server = http.createServer(app);
        server.listen(0, '127.0.0.1', () => {
            const addr = server.address();
            resolve({
                db,
                server,
                baseUrl: `http://127.0.0.1:${addr.port}`,
            });
        });
    });
}

async function reqJson(baseUrl, path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
        redirect: 'manual',
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
    });
    const setCookie = res.headers.get('set-cookie');
    const text = await res.text();
    let json = null;
    try {
        json = text ? JSON.parse(text) : null;
    } catch {
        json = text;
    }
    return { status: res.status, headers: res.headers, setCookie, json };
}

test('health, catalog, guest login, progress, quiz grading, reflection, survey, and tutor analytics flow', async () => {
    const { server, baseUrl } = await startTestServer();
    try {
        // 1. Health & Catalog
        const health = await reqJson(baseUrl, '/api/health');
        assert.equal(health.status, 200);
        assert.equal(health.json.ok, true);
        assert.equal(health.json.games_count, 1);

        const catalog = await reqJson(baseUrl, '/api/catalog');
        assert.equal(catalog.status, 200);
        assert.equal(catalog.json.games.length, 1);
        const slug = catalog.json.games[0].slug;

        // 2. Guest student login & answer keys hidden check
        const guest = await reqJson(baseUrl, '/api/auth/guest', {
            method: 'POST',
            body: JSON.stringify({ alias: 'Nadia Uji', class_name: 'X IPA 1' }),
        });
        assert.equal(guest.status, 200);
        assert.equal(guest.json.session.role, 'STUDENT');
        const studentCookie = guest.setCookie.split(';')[0];

        const gameRes = await reqJson(baseUrl, `/api/games/${slug}`, {
            headers: { Cookie: studentCookie },
        });
        assert.equal(gameRes.status, 200);
        assert.equal(gameRes.json.questionsByType.SUMMATIVE.length, 12);
        assert.equal(gameRes.json.questionsByType.SUMMATIVE[0].accepted_answers, undefined);
        assert.equal(gameRes.json.questionsByType.SUMMATIVE[0].display_answer, undefined);

        // 3. Persist lab & mission progress
        const progRes = await reqJson(baseUrl, `/api/games/${slug}/progress`, {
            method: 'POST',
            headers: { Cookie: studentCookie },
            body: JSON.stringify({ explored_gates: ['AND', 'OR', 'XOR'], completed_missions: [0, 2] }),
        });
        assert.equal(progRes.status, 200);
        assert.deepEqual(progRes.json.progress.state.completed_missions, [0, 2]);
        assert.equal(progRes.json.progress.state.explored_gates.includes('XOR'), true);

        // 4. Submit SUMMATIVE quiz (partial answer checks analytics wrong count)
        const summativeQs = gameRes.json.questionsByType.SUMMATIVE;
        const answers = {};
        answers[summativeQs[0].id] = 1; // ALU (correct)
        const quizRes = await reqJson(baseUrl, `/api/games/${slug}/quiz`, {
            method: 'POST',
            headers: { Cookie: studentCookie },
            body: JSON.stringify({ assessment_type: 'SUMMATIVE', answers }),
        });
        assert.equal(quizRes.status, 200);
        assert.equal(quizRes.json.attempt.score, 7.5);
        assert.equal(quizRes.json.attempt.is_passed, false);

        // 5. Save reflection & usability survey
        const refRes = await reqJson(baseUrl, `/api/games/${slug}/reflections`, {
            method: 'POST',
            headers: { Cookie: studentCookie },
            body: JSON.stringify({
                concept_understood: 'Alur IPO dan gerbang AND serta OR.',
                difficulty_text: 'Membedakan NAND dengan AND pada awalnya.',
                real_world_benefit: 'Kunci brankas ganda dan sensor lampu otomatis.',
            }),
        });
        assert.equal(refRes.status, 200);

        const survRes = await reqJson(baseUrl, `/api/games/${slug}/survey`, {
            method: 'POST',
            headers: { Cookie: studentCookie },
            body: JSON.stringify({
                q_clarity: 5,
                q_usability: 5,
                q_interactivity: 5,
                q_feedback: 4,
                q_satisfaction: 5,
                comment: 'Simulasinya sangat membantu pemahaman.',
            }),
        });
        assert.equal(survRes.status, 200);
        assert.equal(survRes.json.survey.avg_score, 4.8);

        // 6. Student cannot access tutor analytics (403)
        const forbidden = await reqJson(baseUrl, `/api/games/${slug}/analytics`, {
            headers: { Cookie: studentCookie },
        });
        assert.equal(forbidden.status, 403);

        // 7. SSO Tutor login via HMAC token & analytics verification
        const ssoToken = createSsoToken({
            user_id: 'tutor-uuid-1',
            name: 'Pak Giga Tentor',
            role: 'TUTOR',
            grade: 'PTIK UNS',
            exp: Math.floor(Date.now() / 1000) + 60,
        }, config.ssoSecret);

        const ssoLanding = await reqJson(baseUrl, `/sso?token=${encodeURIComponent(ssoToken)}`);
        assert.equal(ssoLanding.status, 302);
        const tutorCookie = ssoLanding.setCookie.split(';')[0];

        const analytics = await reqJson(baseUrl, `/api/games/${slug}/analytics`, {
            headers: { Cookie: tutorCookie },
        });
        assert.equal(analytics.status, 200);
        assert.equal(analytics.json.summary.total_students, 1);
        assert.equal(analytics.json.summary.reflections_count, 1);
        assert.equal(analytics.json.summary.surveys_count, 1);
        assert.equal(analytics.json.summary.avg_survey_score, 4.8);
        assert.equal(analytics.json.question_analytics.length, 12);

        // 8. Cross-subdomain logout clears cookie and guards redirect host
        const meBeforeLogout = await reqJson(baseUrl, '/api/me', {
            headers: { Cookie: tutorCookie },
        });
        assert.equal(meBeforeLogout.json.authenticated, true);

        const safeReturn = `${config.tegohMainUrl.replace(/\/$/, '')}/`;
        const logoutRedirect = await reqJson(
            baseUrl,
            `/logout?next=${encodeURIComponent(safeReturn)}`,
            { headers: { Cookie: tutorCookie } }
        );
        assert.equal(logoutRedirect.status, 302);
        assert.equal(logoutRedirect.headers.get('location'), safeReturn);
        assert.match(logoutRedirect.setCookie || '', /lab_session=;/);

        const unsafeLogout = await reqJson(
            baseUrl,
            '/logout?next=https://evil.example.com/phish',
            { headers: { Cookie: tutorCookie } }
        );
        assert.equal(unsafeLogout.status, 302);
        assert.equal(unsafeLogout.headers.get('location'), config.tegohMainUrl || 'https://tegoh.id');
    } finally {
        server.close();
    }
});
