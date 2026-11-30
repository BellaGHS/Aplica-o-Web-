// Página Conexões: solicitações recebidas (aceitar/recusar), conexões ativas (andamento)
// e solicitações enviadas (cancelar). Os dados vêm de GET /api/conexoes.
document.addEventListener('DOMContentLoaded', () => {
    const { escapar } = Api;
    const listas = {
        recebidas: document.getElementById('lista-recebidas'),
        ativas: document.getElementById('lista-ativas'),
        enviadas: document.getElementById('lista-enviadas'),
    };
    const VAZIO = {
        recebidas: 'Nenhuma solicitação recebida.',
        ativas: 'Nenhuma conexão ativa.',
        enviadas: 'Nenhuma solicitação enviada aguardando resposta.',
    };
    const ANDAMENTO = {
        em_andamento: 'Em andamento',
        concluido: 'Concluído',
        paralisado: 'Paralisado',
    };

    const fundo = document.getElementById('fundo-modal');
    let conexoesPorId = new Map();

    function acoes(c, grupo) {
        if (grupo === 'recebidas') {
            return `
                <button type="button" class="btn-aceitar" data-acao="aceitar">Aceitar</button>
                <button type="button" class="btn-recusar" data-acao="recusar">Recusar</button>`;
        }
        if (grupo === 'enviadas') {
            return `
                <span class="selo-status aguardando">Aguardando resposta</span>
                <button type="button" class="btn-recusar" data-acao="cancelar">Cancelar</button>`;
        }
        // ativa: selo do andamento que abre as outras opções
        const outras = Object.keys(ANDAMENTO).filter((a) => a !== c.andamento);
        return `
            <div class="status-conexao">
                <button type="button" class="selo-status ${c.andamento}" data-abrir-status aria-expanded="false">
                    ${ANDAMENTO[c.andamento]} <i class="bi bi-chevron-down"></i>
                </button>
                <div class="opcoes-status" hidden>
                    ${outras.map((a) => `<button type="button" class="selo-status ${a}" data-andamento="${a}">${ANDAMENTO[a]}</button>`).join('')}
                </div>
            </div>`;
    }

    function cartao(c, grupo) {
        const foto = c.item.imagem ? `<img src="${escapar(c.item.imagem)}" alt="">` : '';
        return `
            <article class="card-maquina" data-id="${escapar(c.id)}">
                <div class="foto-maquina">${foto}</div>
                <div class="info-maquina">
                    <h3>${escapar(c.item.nome)}</h3>
                    <p class="tipo-maquina">${escapar(c.outraPessoa.instituicao || c.outraPessoa.nome)}</p>
                    <div class="meta">
                        <span><i class="bi bi-geo-alt-fill"></i>${escapar(c.item.localizacao || 'Sem localização')}</span>
                        <a role="button" tabindex="0" data-informacoes><i class="bi bi-file-text-fill"></i>Informações</a>
                    </div>
                </div>
                <div class="acoes-conexao">${acoes(c, grupo)}</div>
            </article>`;
    }

    async function carregar() {
        try {
            const dados = await Api.chamar('GET', '/conexoes');
            conexoesPorId = new Map();

            for (const grupo of Object.keys(listas)) {
                dados[grupo].forEach((c) => conexoesPorId.set(String(c.id), c));
                listas[grupo].innerHTML = dados[grupo].length
                    ? dados[grupo].map((c) => cartao(c, grupo)).join('')
                    : `<p class="vazio">${VAZIO[grupo]}</p>`;
            }

            document.getElementById('qtd-todos').textContent = `(${dados.totais.todos})`;
            document.getElementById('qtd-recebidas').textContent = `(${dados.totais.recebidas})`;
            document.getElementById('qtd-ativas').textContent = `(${dados.totais.ativas})`;
        } catch (err) {
            listas.recebidas.innerHTML = `<p class="vazio">${escapar(err.message)}</p>`;
        }
    }

    async function enviar(id, corpo) {
        try {
            await Api.chamar('PUT', `/conexoes/${encodeURIComponent(id)}`, corpo);
            await carregar();
        } catch (err) {
            alert(err.message);
        }
    }

    // ---------- pop-up "Informações" ----------
    const tipoTexto = (tipo) => (tipo === 'maquina' ? 'Máquina' : 'Projeto');

    function abrirInformacoes(c) {
        const linhas = [
            `<p><strong>${tipoTexto(c.item.tipo)}:</strong> ${escapar(c.item.nome)} — ${escapar(c.item.localizacao || 'sem localização')}</p>`,
            `<p><strong>${tipoTexto(c.meuItem.tipo)} seu:</strong> ${escapar(c.meuItem.nome)}</p>`,
            `<p><strong>${c.souSolicitante ? 'Enviado para' : 'Enviado por'}:</strong> ${escapar(c.outraPessoa.nome)}${c.outraPessoa.instituicao ? ` (${escapar(c.outraPessoa.instituicao)})` : ''}</p>`,
        ];
        if (c.mensagem) linhas.push(`<p><strong>Mensagem:</strong> ${escapar(c.mensagem)}</p>`);
        if (c.status === 'aceita') {
            linhas.push(`<p><strong>E-mail:</strong> ${escapar(c.outraPessoa.email || '—')}</p>`);
            linhas.push(`<p><strong>Telefone:</strong> ${escapar(c.outraPessoa.telefone || '—')}</p>`);
        } else {
            linhas.push('<p><em>O e-mail e o telefone aparecem depois que a solicitação for aceita.</em></p>');
        }
        if (c.item.tipo === 'projeto') {
            linhas.push(`<p><a href="/frontend/src/html/hub_digital/projeto/perfil-projeto/?id=${encodeURIComponent(c.item.id)}">Ver detalhes do projeto</a></p>`);
        }

        document.getElementById('modal-titulo').textContent = c.item.nome;
        document.getElementById('modal-corpo').innerHTML = linhas.join('');
        fundo.classList.add('aberto');
    }

    const fecharModal = () => fundo.classList.remove('aberto');
    document.getElementById('fechar-modal').addEventListener('click', fecharModal);
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharModal(); });

    // ---------- cliques nos cards ----------
    document.querySelector('main').addEventListener('click', (e) => {
        const card = e.target.closest('.card-maquina');
        if (!card) return;
        const id = card.dataset.id;

        if (e.target.closest('[data-informacoes]')) {
            abrirInformacoes(conexoesPorId.get(id));
            return;
        }

        const botaoAcao = e.target.closest('[data-acao]');
        if (botaoAcao) {
            enviar(id, { acao: botaoAcao.dataset.acao });
            return;
        }

        const abrir = e.target.closest('[data-abrir-status]');
        if (abrir) {
            const opcoes = abrir.nextElementSibling;
            opcoes.hidden = !opcoes.hidden;
            abrir.setAttribute('aria-expanded', String(!opcoes.hidden));
            return;
        }

        const opcao = e.target.closest('[data-andamento]');
        if (opcao) enviar(id, { andamento: opcao.dataset.andamento });
    });

    // "Informações" também abre pelo teclado
    document.querySelector('main').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('[data-informacoes]')) e.target.click();
    });

    carregar();
});
