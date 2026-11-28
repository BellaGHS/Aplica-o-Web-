// Funções usadas por várias páginas do hub. Carregar ANTES do script da página.
const Api = (() => {
    const LOGIN = '/frontend/src/html/site/index.html#login';

    function token() {
        return sessionStorage.getItem('token');
    }

    // Faz a requisição com o token. "corpo" pode ser FormData (arquivos) ou objeto (vira JSON).
    async function chamar(metodo, rota, corpo) {
        if (!token()) {
            location.replace(LOGIN); // o menu-recursos.js normalmente já redirecionou antes
            throw new Error('Faça login para continuar.');
        }

        const opcoes = { method: metodo, headers: { Authorization: `Bearer ${token()}` } };
        if (corpo instanceof FormData) {
            opcoes.body = corpo;
        } else if (corpo !== undefined) {
            opcoes.headers['Content-Type'] = 'application/json';
            opcoes.body = JSON.stringify(corpo);
        }

        const res = await fetch(`/api${rota}`, opcoes);
        const resposta = await res.json().catch(() => ({}));

        if (res.status === 401) {
            sessionStorage.removeItem('token');
            alert(resposta.mensagem || 'Sua sessão expirou. Faça login novamente.');
            location.href = LOGIN;
            throw new Error('Sessão expirada');
        }
        if (!res.ok) throw new Error(resposta.mensagem || 'Erro na requisição');
        return resposta;
    }

    // Evita que texto digitado por usuários vire HTML na página.
    function escapar(texto) {
        return String(texto ?? '').replace(/[&<>"']/g, (c) => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
        ));
    }

    return { chamar, escapar, token };
})();
