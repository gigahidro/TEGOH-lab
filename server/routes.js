import express from 'express';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import {
    clearSessionCookie,
    requireSession,
    requireTutor,
    setSessionCookie,
    upsertSsoSession,
    verifySsoToken,
} from './auth.js';

function parseJsonSafe(raw, fallback) {
    try {
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function normalizeAnswerText(val) {
    return String(val ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

function isCorrectQuestionAnswer(questionRow, userAnswer) {
    const accepted = parseJsonSafe(questionRow.accepted_answers_json, []);
    if (questionRow.question_type === 'MULTIPLE_CHOICE') {
        if (userAnswer === null || userAnswer === undefined || userAnswer === '' || Number.isNaN(Number(userAnswer))) {
            return false;
        }
        return accepted.map((v) => Number(v)).includes(Number(userAnswer));
    }
    const normalized = normalizeAnswerText(userAnswer);
    if (!normalized) return false;
    return accepted.some((ans) => normalizeAnswerText(ans) === normalized);
}

function formatGameSummary(row, progressRow = null, questionCount = 0) {
    return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        subject_name: row.subject_name,
        grade_level: row.grade_level,
        element_name: row.element_name,
        learning_model: row.learning_model,
        duration_label: row.duration_label,
        summary: row.summary,
        game_type: row.game_type,
        game_config: parseJsonSafe(row.game_config_json, {}),
        passing_score: row.passing_score,
        questions_count: questionCount,
        progress: progressRow
            ? {
                  state: parseJsonSafe(progressRow.state_json, {}),
                  best_score: progressRow.best_score,
                  is_passed: Boolean(progressRow.is_passed),
                  last_accessed_at: progressRow.last_accessed_at,
              }
            : null,
    };
}

function csvCell(val) {
    const str = String(val ?? '');
    const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
}

export function createApiRouter(db) {
    const router = express.Router();

    router.get('/health', (_req, res) => {
        const countRow = db.prepare('SELECT COUNT(*) AS c FROM games').get();
        res.json({
            ok: true,
            service: 'tegoh-learning-lab',
            games_count: countRow?.c || 0,
            timestamp: new Date().toISOString(),
        });
    });

    router.get('/me', (req, res) => {
        res.json({
            authenticated: Boolean(req.labSession),
            session: req.labSession
                ? {
                      id: req.labSession.id,
                      alias: req.labSession.alias,
                      class_name: req.labSession.class_name,
                      role: req.labSession.role,
                      auth_source: req.labSession.auth_source,
                      tegoh_user_id: req.labSession.tegoh_user_id,
                  }
                : null,
            tegoh_main_url: config.tegohMainUrl,
        });
    });

    router.post('/auth/guest', (req, res) => {
        const alias = String(req.body?.alias || '').trim().slice(0, 80);
        const className = String(req.body?.class_name || 'X SMA').trim().slice(0, 60) || 'X SMA';
        const tutorCode = String(req.body?.tutor_code || '').trim();

        if (!alias || alias.length < 2) {
            return res.status(422).json({
                success: false,
                message: 'Nama atau alias minimal 2 karakter.',
            });
        }

        let role = 'STUDENT';
        if (tutorCode) {
            if (!config.demoTutorCode || tutorCode !== config.demoTutorCode) {
                return res.status(403).json({
                    success: false,
                    message: 'Kode akses mode Guru/Penguji tidak sesuai.',
                });
            }
            role = 'TUTOR';
        }

        const sessionId = randomUUID();
        db.prepare(`
            INSERT INTO sessions (id, tego_id_placeholder, alias, class_name, role, auth_source)
            VALUES (?, NULL, ?, ?, ?, 'guest_demo')
        `.replace('tego_id_placeholder', 'tegoh_user_id')).run(sessionId, alias, className, role);

        setSessionCookie(res, sessionId);
        const created = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);

        return res.json({
            success: true,
            session: {
                id: created.id,
                alias: created.alias,
                class_name: created.class_name,
                role: created.role,
                auth_source: created.auth_source,
            },
        });
    });

    router.post('/auth/sso', (req, res) => {
        const token = req.body?.token;
        const verified = verifySsoToken(token);
        if (!verified.valid) {
            return res.status(401).json({
                success: false,
                message: verified.reason,
            });
        }

        const session = upsertSsoSession(db, verified.payload);
        setSessionCookie(res, session.id);
        return res.json({
            success: true,
            session: {
                id: session.id,
                alias: session.alias,
                class_name: session.class_name,
                role: session.role,
                auth_source: session.auth_source,
                tegoh_user_id: session.tegoh_user_id,
            },
        });
    });

    router.post('/auth/logout', (_req, res) => {
        clearSessionCookie(res);
        res.json({ success: true });
    });

    // Katalog publik (dapat dipanggil oleh frontend Hub maupun web utama TEGOH2 bila perlu)
    router.get('/catalog', (req, res) => {
        const games = db
            .prepare('SELECT * FROM games WHERE is_published = 1 ORDER BY created_at DESC')
            .all();

        const countStmt = db.prepare('SELECT COUNT(*) AS c FROM questions WHERE game_id = ?');
        const progStmt = db.prepare('SELECT * FROM game_progress WHERE game_id = ? AND session_id = ?');

        const items = games.map((g) => {
            const qCount = countStmt.get(g.id)?.c || 0;
            const prog = req.labSession ? progStmt.get(g.id, req.labSession.id) : null;
            return formatGameSummary(g, prog, qCount);
        });

        res.json({
            games: items,
        });
    });

    // Detail modul/game beserta soal (tanpa membocorkan kunci jawaban!)
    router.get('/games/:slug', requireSession, (req, res) => {
        const game = db
            .prepare('SELECT * FROM games WHERE slug = ? AND is_published = 1')
            .get(req.params.slug);

        if (!game) {
            return res.status(404).json({ success: false, message: 'Modul game tidak ditemukan.' });
        }

        const gameConfig = parseJsonSafe(game.game_config_json, {});
        let progress = db
            .prepare('SELECT * FROM game_progress WHERE game_id = ? AND session_id = ?')
            .get(game.id, req.labSession.id);

        if (!progress) {
            const progId = randomUUID();
            const defaultState = gameConfig.default_state || { explored_gates: ['AND'], completed_missions: [] };
            db.prepare(`
                INSERT INTO game_progress (id, game_id, session_id, state_json, is_passed, last_accessed_at)
                VALUES (?, ?, ?, ?, 0, datetime('now'))
            `).run(progId, game.id, req.labSession.id, JSON.stringify(defaultState));
            progress = db.prepare('SELECT * FROM game_progress WHERE id = ?').get(progId);
        } else {
            db.prepare("UPDATE game_progress SET last_accessed_at = datetime('now') WHERE id = ?").run(progress.id);
        }

        const rawQuestions = db
            .prepare('SELECT * FROM questions WHERE game_id = ? ORDER BY assessment_type, sort_order')
            .all(game.id);

        const questionsByType = {};
        for (const q of rawQuestions) {
            if (!questionsByType[q.assessment_type]) {
                questionsByType[q.assessment_type] = [];
            }
            questionsByType[q.assessment_type].push({
                id: q.id,
                assessment_type: q.assessment_type,
                question_type: q.question_type,
                tp_code: q.tp_code,
                question_text: q.question_text,
                options: parseJsonSafe(q.options_json, null),
                points: q.points,
                sort_order: q.sort_order,
            });
        }

        const attempts = db
            .prepare(`
                SELECT id, assessment_type, score, max_score, percentage,
                       mc_correct, mc_total, short_correct, short_total,
                       is_passed, completed_at
                FROM attempts
                WHERE game_id = ? AND session_id = ?
                ORDER BY created_at DESC
                LIMIT 10
            `)
            .all(game.id, req.labSession.id)
            .map((a) => ({ ...a, is_passed: Boolean(a.is_passed) }));

        const myReflections = db
            .prepare(`
                SELECT id, concept_understood, difficulty_text, real_world_benefit, created_at
                FROM reflections
                WHERE game_id = ? AND session_id = ?
                ORDER BY created_at DESC
                LIMIT 10
            `)
            .all(game.id, req.labSession.id);

        const mySurvey = db
            .prepare(`
                SELECT id, q_clarity, q_usability, q_interactivity, q_feedback, q_satisfaction, avg_score, comment, created_at
                FROM usability_surveys
                WHERE game_id = ? AND session_id = ?
                ORDER BY created_at DESC
                LIMIT 1
            `)
            .get(game.id, req.labSession.id);

        return res.json({
            game: {
                id: game.id,
                slug: game.slug,
                title: game.title,
                subject_name: game.subject_name,
                grade_level: game.grade_level,
                element_name: game.element_name,
                learning_model: game.learning_model,
                duration_label: game.duration_label,
                summary: game.summary,
                capaian_pembelajaran: game.capaian_pembelajaran,
                objectives: parseJsonSafe(game.objectives_json, []),
                lesson_plan: parseJsonSafe(game.lesson_plan_json, {}),
                materials_content: parseJsonSafe(game.materials_content_json, {}),
                game_type: game.game_type,
                game_config: gameConfig,
                passing_score: game.passing_score,
            },
            progress: {
                state: parseJsonSafe(progress.state_json, {}),
                best_score: progress.best_score,
                is_passed: Boolean(progress.is_passed),
            },
            questionsByType,
            attempts,
            reflections: myReflections,
            survey: mySurvey || null,
        });
    });

    // Simpan progres simulasi / misi (mendukung logic_gates maupun state_json generik untuk game baru)
    router.post('/games/:slug/progress', requireSession, (req, res) => {
        const game = db
            .prepare('SELECT * FROM games WHERE slug = ? AND is_published = 1')
            .get(req.params.slug);
        if (!game) {
            return res.status(404).json({ success: false, message: 'Modul game tidak ditemukan.' });
        }

        const gameConfig = parseJsonSafe(game.game_config_json, {});
        let progress = db
            .prepare('SELECT * FROM game_progress WHERE game_id = ? AND session_id = ?')
            .get(game.id, req.labSession.id);

        const currentState = progress
            ? parseJsonSafe(progress.state_json, {})
            : { ...(gameConfig.default_state || {}) };

        const nextState = { ...currentState };

        if (game.game_type === 'logic_gates') {
            const validGates = new Set(['AND', 'OR', 'NOT', 'NAND', 'XOR']);
            if (Array.isArray(req.body?.explored_gates)) {
                const incomingGates = req.body.explored_gates.filter((g) => validGates.has(g));
                nextState.explored_gates = Array.from(
                    new Set([...(currentState.explored_gates || ['AND']), ...incomingGates])
                );
            }
            if (Array.isArray(req.body?.completed_missions)) {
                const incomingMissions = req.body.completed_missions
                    .map((n) => Number(n))
                    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 10);
                nextState.completed_missions = Array.from(
                    new Set([...(currentState.completed_missions || []), ...incomingMissions])
                ).sort((a, b) => a - b);
            }
        }

        // Dukungan state generik untuk game baru di masa depan
        if (req.body?.state && typeof req.body.state === 'object' && !Array.isArray(req.body.state)) {
            Object.assign(nextState, req.body.state);
        }

        if (!progress) {
            const progId = randomUUID();
            db.prepare(`
                INSERT INTO game_progress (id, game_id, session_id, state_json, is_passed, last_accessed_at)
                VALUES (?, ?, ?, ?, 0, datetime('now'))
            `).run(progId, game.id, req.labSession.id, JSON.stringify(nextState));
            progress = db.prepare('SELECT * FROM game_progress WHERE id = ?').get(progId);
        } else {
            db.prepare(`
                UPDATE game_progress
                SET state_json = ?, last_accessed_at = datetime('now'), updated_at = datetime('now')
                WHERE id = ?
            `).run(JSON.stringify(nextState), progress.id);
            progress = db.prepare('SELECT * FROM game_progress WHERE id = ?').get(progress.id);
        }

        return res.json({
            success: true,
            progress: {
                state: parseJsonSafe(progress.state_json, {}),
                best_score: progress.best_score,
                is_passed: Boolean(progress.is_passed),
            },
        });
    });

    // Koreksi kuis di server + simpan riwayat skor
    router.post('/games/:slug/quiz', requireSession, (req, res) => {
        const game = db
            .prepare('SELECT * FROM games WHERE slug = ? AND is_published = 1')
            .get(req.params.slug);
        if (!game) {
            return res.status(404).json({ success: false, message: 'Modul game tidak ditemukan.' });
        }

        const assessmentType = String(req.body?.assessment_type || '');
        const submittedAnswers = req.body?.answers;

        if (!['DIAGNOSTIC', 'FORMATIVE', 'SUMMATIVE'].includes(assessmentType)) {
            return res.status(422).json({ success: false, message: 'Jenis asesmen tidak valid.' });
        }
        if (!submittedAnswers || typeof submittedAnswers !== 'object' || Array.isArray(submittedAnswers)) {
            return res.status(422).json({ success: false, message: 'Format jawaban tidak valid.' });
        }

        const questions = db
            .prepare('SELECT * FROM questions WHERE game_id = ? AND assessment_type = ? ORDER BY sort_order')
            .all(game.id, assessmentType);

        if (questions.length === 0) {
            return res.status(422).json({ success: false, message: 'Soal untuk asesmen ini belum tersedia.' });
        }

        let totalScore = 0;
        let maxScore = 0;
        let mcCorrect = 0;
        let mcTotal = 0;
        let shortCorrect = 0;
        let shortTotal = 0;
        const review = [];

        for (const q of questions) {
            const userAnswer = submittedAnswers[q.id] ?? null;
            const isCorrect = isCorrectQuestionAnswer(q, userAnswer);
            const pts = Number(q.points);
            maxScore += pts;
            if (isCorrect) totalScore += pts;

            let userDisplay = 'Tidak dijawab';
            const opts = parseJsonSafe(q.options_json, null);
            if (q.question_type === 'MULTIPLE_CHOICE') {
                mcTotal++;
                if (isCorrect) mcCorrect++;
                if (userAnswer !== null && userAnswer !== '' && !Number.isNaN(Number(userAnswer)) && opts?.[Number(userAnswer)]) {
                    userDisplay = opts[Number(userAnswer)];
                }
            } else {
                shortTotal++;
                if (isCorrect) shortCorrect++;
                if (userAnswer !== null && String(userAnswer).trim() !== '') {
                    userDisplay = String(userAnswer).trim();
                }
            }

            review.push({
                question_id: q.id,
                question_type: q.question_type,
                tp_code: q.tp_code,
                question_text: q.question_text,
                user_answer_display: userDisplay,
                correct_answer_display: q.display_answer,
                is_correct: isCorrect,
                points_earned: isCorrect ? pts : 0,
                points_max: pts,
                explanation: q.explanation,
            });
        }

        const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 10000) / 100 : 0;
        const isPassed = percentage >= game.passing_score;

        const attemptId = randomUUID();
        db.prepare(`
            INSERT INTO attempts (
                id, game_id, session_id, assessment_type,
                score, max_score, percentage,
                mc_correct, mc_total, short_correct, short_total,
                is_passed, answers_payload_json, completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `).run(
            attemptId,
            game.id,
            req.labSession.id,
            assessmentType,
            Math.round(totalScore * 100) / 100,
            Math.round(maxScore * 100) / 100,
            percentage,
            mcCorrect,
            mcTotal,
            shortCorrect,
            shortTotal,
            isPassed ? 1 : 0,
            JSON.stringify(review)
        );

        let progress = db
            .prepare('SELECT * FROM game_progress WHERE game_id = ? AND session_id = ?')
            .get(game.id, req.labSession.id);

        if (!progress) {
            const gameConfig = parseJsonSafe(game.game_config_json, {});
            const progId = randomUUID();
            db.prepare(`
                INSERT INTO game_progress (id, game_id, session_id, state_json, best_score, is_passed, last_accessed_at)
                VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
            `).run(
                progId,
                game.id,
                req.labSession.id,
                JSON.stringify(gameConfig.default_state || {}),
                assessmentType === 'SUMMATIVE' ? percentage : null,
                assessmentType === 'SUMMATIVE' && isPassed ? 1 : 0
            );
            progress = db.prepare('SELECT * FROM game_progress WHERE id = ?').get(progId);
        } else if (assessmentType === 'SUMMATIVE') {
            const nextBest = progress.best_score === null || percentage > progress.best_score
                ? percentage
                : progress.best_score;
            const nextPassed = progress.is_passed || isPassed ? 1 : 0;
            db.prepare(`
                UPDATE game_progress
                SET best_score = ?, is_passed = ?, last_accessed_at = datetime('now'), updated_at = datetime('now')
                WHERE id = ?
            `).run(nextBest, nextPassed, progress.id);
            progress = db.prepare('SELECT * FROM game_progress WHERE id = ?').get(progress.id);
        }

        const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);

        return res.json({
            success: true,
            attempt: {
                id: attempt.id,
                assessment_type: attempt.assessment_type,
                score: attempt.score,
                max_score: attempt.max_score,
                percentage: attempt.percentage,
                mc_correct: attempt.mc_correct,
                mc_total: attempt.mc_total,
                short_correct: attempt.short_correct,
                short_total: attempt.short_total,
                is_passed: Boolean(attempt.is_passed),
                completed_at: attempt.completed_at,
            },
            review,
            progress: {
                state: parseJsonSafe(progress.state_json, {}),
                best_score: progress.best_score,
                is_passed: Boolean(progress.is_passed),
            },
        });
    });

    // Simpan refleksi belajar siswa (fitur baru untuk TP)
    router.post('/games/:slug/reflections', requireSession, (req, res) => {
        const game = db
            .prepare('SELECT * FROM games WHERE slug = ? AND is_published = 1')
            .get(req.params.slug);
        if (!game) {
            return res.status(404).json({ success: false, message: 'Modul game tidak ditemukan.' });
        }

        const conceptUnderstood = String(req.body?.concept_understood || '').trim().slice(0, 1000);
        const difficultyText = String(req.body?.difficulty_text || '').trim().slice(0, 1000);
        const realWorldBenefit = String(req.body?.real_world_benefit || '').trim().slice(0, 1000);

        if (conceptUnderstood.length < 5 || difficultyText.length < 5 || realWorldBenefit.length < 5) {
            return res.status(422).json({
                success: false,
                message: 'Isi seluruh kolom refleksi minimal 5 karakter.',
            });
        }

        const id = randomUUID();
        db.prepare(`
            INSERT INTO reflections (id, game_id, session_id, concept_understood, difficulty_text, real_world_benefit)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(id, game.id, req.labSession.id, conceptUnderstood, difficultyText, realWorldBenefit);

        const created = db
            .prepare('SELECT id, concept_understood, difficulty_text, real_world_benefit, created_at FROM reflections WHERE id = ?')
            .get(id);

        return res.json({
            success: true,
            reflection: created,
        });
    });

    // Simpan kuesioner uji coba / evaluasi kelayakan media TP (skala Likert 1-5)
    router.post('/games/:slug/survey', requireSession, (req, res) => {
        const game = db
            .prepare('SELECT * FROM games WHERE slug = ? AND is_published = 1')
            .get(req.params.slug);
        if (!game) {
            return res.status(404).json({ success: false, message: 'Modul game tidak ditemukan.' });
        }

        const keys = ['q_clarity', 'q_usability', 'q_interactivity', 'q_feedback', 'q_satisfaction'];
        const scores = {};
        for (const k of keys) {
            const v = Number(req.body?.[k]);
            if (!Number.isInteger(v) || v < 1 || v > 5) {
                return res.status(422).json({
                    success: false,
                    message: 'Semua indikator evaluasi harus bernilai skala 1 sampai 5.',
                });
            }
            scores[k] = v;
        }

        const avg = Math.round(((scores.q_clarity + scores.q_usability + scores.q_interactivity + scores.q_feedback + scores.q_satisfaction) / 5) * 100) / 100;
        const comment = String(req.body?.comment || '').trim().slice(0, 1000);
        const respondentRole = String(req.body?.respondent_role || req.labSession.role || 'STUDENT').slice(0, 30);

        const id = randomUUID();
        db.prepare(`
            INSERT INTO usability_surveys (
                id, game_id, session_id, respondent_role,
                q_clarity, q_usability, q_interactivity, q_feedback, q_satisfaction,
                avg_score, comment
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            id,
            game.id,
            req.labSession.id,
            respondentRole,
            scores.q_clarity,
            scores.q_usability,
            scores.q_interactivity,
            scores.q_feedback,
            scores.q_satisfaction,
            avg,
            comment
        );

        const created = db
            .prepare(`
                SELECT id, respondent_role, q_clarity, q_usability, q_interactivity, q_feedback, q_satisfaction, avg_score, comment, created_at
                FROM usability_surveys WHERE id = ?
            `)
            .get(id);

        return res.json({
            success: true,
            survey: created,
        });
    });

    function buildAnalyticsPayload(game, sourceFilter = 'all') {
        const sourceClause = ['tegoh_sso', 'guest_demo'].includes(sourceFilter)
            ? 'AND s.auth_source = ?'
            : '';
        const sourceParams = sourceClause ? [sourceFilter] : [];

        const progressRows = db
            .prepare(`
                SELECT gp.*, s.alias, s.class_name, s.role, s.auth_source
                FROM game_progress gp
                JOIN sessions s ON s.id = gp.session_id
                WHERE gp.game_id = ? AND s.role = 'STUDENT' ${sourceClause}
                ORDER BY gp.last_accessed_at DESC
            `)
            .all(game.id, ...sourceParams);

        const reflectionCountsBySession = new Map();
        const refRows = db
            .prepare(`
                SELECT r.*, s.alias, s.class_name, s.auth_source
                FROM reflections r
                JOIN sessions s ON s.id = r.session_id
                WHERE r.game_id = ? ${sourceClause}
                ORDER BY r.created_at DESC
            `)
            .all(game.id, ...sourceParams);

        for (const r of refRows) {
            reflectionCountsBySession.set(r.session_id, (reflectionCountsBySession.get(r.session_id) || 0) + 1);
        }

        const students = progressRows.map((p) => {
            const st = parseJsonSafe(p.state_json, {});
            return {
                session_id: p.session_id,
                student_name: p.alias,
                class_name: p.class_name,
                auth_source: p.auth_source,
                gates_count: Array.isArray(st.explored_gates) ? st.explored_gates.length : 0,
                missions_count: Array.isArray(st.completed_missions) ? st.completed_missions.length : 0,
                best_score: p.best_score,
                is_passed: Boolean(p.is_passed),
                reflections_count: reflectionCountsBySession.get(p.session_id) || 0,
                last_accessed_at: p.last_accessed_at,
            };
        });

        const attemptRows = db
            .prepare(`
                SELECT a.*, s.auth_source
                FROM attempts a
                JOIN sessions s ON s.id = a.session_id
                WHERE a.game_id = ? ${sourceClause}
                ORDER BY a.created_at DESC
            `)
            .all(game.id, ...sourceParams);

        // Analisis butir soal tersulit
        const itemStatsMap = new Map();
        for (const a of attemptRows) {
            const payload = parseJsonSafe(a.answers_payload_json, []);
            for (const item of payload) {
                const key = item.question_id;
                if (!itemStatsMap.has(key)) {
                    itemStatsMap.set(key, {
                        question_id: key,
                        tp_code: item.tp_code || '-',
                        question_text: item.question_text,
                        total_answered: 0,
                        correct_count: 0,
                        wrong_count: 0,
                    });
                }
                const stat = itemStatsMap.get(key);
                stat.total_answered++;
                if (item.is_correct) {
                    stat.correct_count++;
                } else {
                    stat.wrong_count++;
                }
            }
        }

        const questionAnalytics = Array.from(itemStatsMap.values())
            .map((st) => ({
                ...st,
                accuracy_pct: st.total_answered > 0 ? Math.round((st.correct_count / st.total_answered) * 100) : 0,
            }))
            .sort((a, b) => a.accuracy_pct - b.accuracy_pct);

        const surveyRows = db
            .prepare(`
                SELECT u.*, s.alias, s.class_name, s.auth_source
                FROM usability_surveys u
                JOIN sessions s ON s.id = u.session_id
                WHERE u.game_id = ? ${sourceClause}
                ORDER BY u.created_at DESC
            `)
            .all(game.id, ...sourceParams);

        const scoredStudents = students.filter((s) => s.best_score !== null);
        const passedStudents = students.filter((s) => s.is_passed);
        const avgBestScore = scoredStudents.length > 0
            ? Math.round((scoredStudents.reduce((acc, s) => acc + Number(s.best_score), 0) / scoredStudents.length) * 100) / 100
            : 0;
        const passRate = students.length > 0
            ? Math.round((passedStudents.length / students.length) * 100)
            : 0;

        const surveySummary = {
            count: surveyRows.length,
            avg_overall: 0,
            clarity: 0,
            usability: 0,
            interactivity: 0,
            feedback: 0,
            satisfaction: 0,
        };
        if (surveyRows.length > 0) {
            const n = surveyRows.length;
            surveySummary.avg_overall = Math.round((surveyRows.reduce((a, r) => a + r.avg_score, 0) / n) * 100) / 100;
            surveySummary.clarity = Math.round((surveyRows.reduce((a, r) => a + r.q_clarity, 0) / n) * 100) / 100;
            surveySummary.usability = Math.round((surveyRows.reduce((a, r) => a + r.q_usability, 0) / n) * 100) / 100;
            surveySummary.interactivity = Math.round((surveyRows.reduce((a, r) => a + r.q_interactivity, 0) / n) * 100) / 100;
            surveySummary.feedback = Math.round((surveyRows.reduce((a, r) => a + r.q_feedback, 0) / n) * 100) / 100;
            surveySummary.satisfaction = Math.round((surveyRows.reduce((a, r) => a + r.q_satisfaction, 0) / n) * 100) / 100;
        }

        return {
            source_filter: sourceFilter,
            summary: {
                total_students: students.length,
                passed_count: passedStudents.length,
                pass_rate: passRate,
                avg_best_score: avgBestScore,
                total_attempts: attemptRows.length,
                reflections_count: refRows.length,
                surveys_count: surveyRows.length,
                avg_survey_score: surveySummary.avg_overall,
            },
            students,
            question_analytics: questionAnalytics,
            reflections: refRows.slice(0, 30),
            survey_summary: surveySummary,
            surveys: surveyRows.slice(0, 30),
        };
    }

    // Dashboard Analitik Guru (khusus TUTOR / ADMIN)
    router.get('/games/:slug/analytics', requireTutor, (req, res) => {
        const game = db
            .prepare('SELECT * FROM games WHERE slug = ? AND is_published = 1')
            .get(req.params.slug);
        if (!game) {
            return res.status(404).json({ success: false, message: 'Modul game tidak ditemukan.' });
        }

        const sourceFilter = String(req.query?.source || 'all');
        return res.json(buildAnalyticsPayload(game, sourceFilter));
    });

    // Ekspor CSV rekap capaian & evaluasi uji coba TP
    router.get('/games/:slug/analytics/export.csv', requireTutor, (req, res) => {
        const game = db
            .prepare('SELECT * FROM games WHERE slug = ? AND is_published = 1')
            .get(req.params.slug);
        if (!game) {
            return res.status(404).json({ success: false, message: 'Modul game tidak ditemukan.' });
        }

        const data = buildAnalyticsPayload(game, String(req.query?.source || 'all'));
        const lines = [];
        lines.push('REKAP CAPAIAN SISWA');
        lines.push(['Nama/Alias', 'Kelas', 'Sumber Sesi', 'Gerbang Lab', 'Misi Selesai', 'Skor Terbaik', 'Status', 'Jumlah Refleksi', 'Akses Terakhir'].map(csvCell).join(','));
        for (const s of data.students) {
            lines.push([
                s.student_name,
                s.class_name,
                s.auth_source,
                `${s.gates_count}/5`,
                `${s.missions_count}/4`,
                s.best_score ?? '-',
                s.is_passed ? 'Tuntas' : 'Proses',
                s.reflections_count,
                s.last_accessed_at,
            ].map(csvCell).join(','));
        }
        lines.push('');
        lines.push('REKAP KUESIONER EVALUASI MEDIA (SKALA 1-5)');
        lines.push(['Responden', 'Kelas', 'Peran', 'Kejelasan Materi', 'Kemudahan', 'Interaktivitas', 'Umpan Balik', 'Kepuasan', 'Rata-rata', 'Komentar', 'Waktu'].map(csvCell).join(','));
        for (const sv of data.surveys) {
            lines.push([
                sv.alias,
                sv.class_name,
                sv.respondent_role,
                sv.q_clarity,
                sv.q_usability,
                sv.q_interactivity,
                sv.q_feedback,
                sv.q_satisfaction,
                sv.avg_score,
                sv.comment || '',
                sv.created_at,
            ].map(csvCell).join(','));
        }

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="rekap-${game.slug}.csv"`);
        return res.send('\uFEFF' + lines.join('\r\n'));
    });

    return router;
}
