async function request(url, options = {}) {
    const res = await fetch(url, {
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        ...options,
    });
    const text = await res.text();
    let data = {};
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        data = { message: text };
    }
    if (!res.ok) {
        const err = new Error(data.message || `Request gagal (${res.status})`);
        err.status = res.status;
        err.data = data;
        throw err;
    }
    return data;
}

export const api = {
    getMe: () => request('/api/me'),
    loginGuest: (payload) => request('/api/auth/guest', { method: 'POST', body: JSON.stringify(payload) }),
    loginSso: (token) => request('/api/auth/sso', { method: 'POST', body: JSON.stringify({ token }) }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    getCatalog: () => request('/api/catalog'),
    getGame: (slug) => request(`/api/games/${encodeURIComponent(slug)}`),
    saveProgress: (slug, payload) =>
        request(`/api/games/${encodeURIComponent(slug)}/progress`, {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
    submitQuiz: (slug, payload) =>
        request(`/api/games/${encodeURIComponent(slug)}/quiz`, {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
    saveReflection: (slug, payload) =>
        request(`/api/games/${encodeURIComponent(slug)}/reflections`, {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
    saveSurvey: (slug, payload) =>
        request(`/api/games/${encodeURIComponent(slug)}/survey`, {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
    getAnalytics: (slug, source = 'all') =>
        request(`/api/games/${encodeURIComponent(slug)}/analytics?source=${encodeURIComponent(source)}`),
};
