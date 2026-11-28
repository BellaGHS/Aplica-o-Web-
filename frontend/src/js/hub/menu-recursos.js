// Navegação do hub — carregado em TODAS as páginas do hub.
// 1. Sem login -> página de login.
// 2. Páginas só de um tipo de usuário (<body data-somente="maquina|projeto">):
//    o outro tipo é mandado para o início.
// 3. Ajusta o menu "Minhas máquinas"/"Meus projetos" e os botões de cadastro conforme o tipo.
// 4. "Sair" apaga o login guardado no navegador.
(() => {
    const HUB = '/frontend/src/html/hub_digital';
    const LOGIN = '/frontend/src/html/site/index.html#login';

    const token = sessionStorage.getItem('token');
    let usuario = null;
    try {
        usuario = JSON.parse(sessionStorage.getItem('usuario') || 'null');
    } catch {
        usuario = null;
    }

    if (!token || !usuario) {
        location.replace(LOGIN);
        return;
    }

    const somente = document.body.dataset.somente;
    if (somente && somente !== usuario.fornece) {
        location.replace(`${HUB}/maquinas/inicio-hub/`);
        return;
    }

    const recursos = usuario.fornece === 'projeto'
        ? { href: `${HUB}/projeto/meus-projetos/`, icone: 'bi-clipboard2-check-fill', texto: 'Meus projetos', cadastrar: `${HUB}/projeto/cadastrar-projeto/` }
        : { href: `${HUB}/maquinas/minhas-maquinas/`, icone: 'bi-printer-fill', texto: 'Minhas máquinas', cadastrar: `${HUB}/maquinas/cadastrar-maquina/` };

    const menu = document.getElementById('menu-recursos');
    if (menu) {
        menu.href = recursos.href;
        menu.innerHTML = `<i class="bi ${recursos.icone}"></i> <span>${recursos.texto}</span>`;
    }

    document.querySelectorAll('[data-link="cadastrar-item"]').forEach((link) => {
        link.href = recursos.cadastrar;
    });

    document.querySelectorAll('a[href$="/site/index.html"]').forEach((link) => {
        link.addEventListener('click', () => sessionStorage.clear());
    });
})();
