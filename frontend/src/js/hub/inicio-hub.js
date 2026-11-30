// Início do hub: quem tem máquina vê projetos; quem tem projeto vê máquinas.
// A API já devolve a lista ordenada pela distância até a cidade do perfil.
document.addEventListener('DOMContentLoaded', () => {
    const lista = document.getElementById('lista-resultados');
    const contador = document.getElementById('contador');
    const campoBusca = document.getElementById('filtro-texto');
    const campoRaio = document.getElementById('filtro-raio');
    const botaoFiltros = document.getElementById('btn-filtros');
    const painelFiltros = document.getElementById('painel-filtros');
    const { escapar } = Api;

    const distancia = (km) => (km == null ? '' : `<span class="selo">${km < 1 ? 'menos de 1' : km.toLocaleString('pt-BR')} km</span>`);

    function cartaoProjeto(p) {
        const detalhes = [
            `${p.quantidadePecas} peça(s)`,
            p.tipoPeca,
            p.materiais,
            p.prazo ? `prazo ${new Date(`${p.prazo}T00:00`).toLocaleDateString('pt-BR')}` : '',
            p.urgencia === 'urgente' ? 'urgente' : '',
        ].filter(Boolean).map(escapar).join(' · ');

        return `
            <article class="card-projeto">
                <div class="card-icone"><i class="bi bi-clipboard2-fill"></i></div>
                <div class="card-info">
                    <h3>${escapar(p.tituloProjeto)}</h3>
                    <p class="card-meta"><i class="bi bi-geo-alt-fill"></i> ${escapar(p.localizacao || 'Sem localização')} ${distancia(p.distanciaKm)}</p>
                    <p class="card-meta">${detalhes}</p>
                    <p class="card-meta">Publicado por <strong>${escapar(p.dono?.nome || '—')}</strong></p>
                </div>
                <div class="card-botoes">
                    <a class="btn-detalhes" href="/frontend/src/html/hub_digital/projeto/perfil-projeto/?id=${encodeURIComponent(p.id)}">Detalhes</a>
                    <button type="button" class="btn-detalhes" data-conectar="projeto" data-id="${escapar(p.id)}" data-nome="${escapar(p.tituloProjeto)}">Oferecer impressão</button>
                </div>
            </article>`;
    }

    function cartaoMaquina(m) {
        const detalhes = [[m.marca, m.modelo].filter(Boolean).join(' '), m.materiais.join(', ')]
            .filter(Boolean).map(escapar).join(' · ');
        const foto = m.imagemUrl
            ? `<img src="${escapar(m.imagemUrl)}" alt="">`
            : '<i class="bi bi-printer-fill"></i>';

        return `
            <article class="card-projeto">
                <div class="card-icone">${foto}</div>
                <div class="card-info">
                    <h3>${escapar(m.nomeImpressora)}</h3>
                    <p class="card-meta"><i class="bi bi-geo-alt-fill"></i> ${escapar(m.localizacao || 'Sem localização')} ${distancia(m.distanciaKm)}</p>
                    <p class="card-meta">${detalhes}</p>
                    <p class="card-descricao" hidden>${escapar(m.descricao)}</p>
                    <p class="card-meta">Fornecida por <strong>${escapar(m.dono?.nome || '—')}</strong></p>
                </div>
                <div class="card-botoes">
                    <button type="button" class="btn-detalhes" data-ver-descricao>Detalhes</button>
                    <button type="button" class="btn-detalhes" data-conectar="maquina" data-id="${escapar(m.id)}" data-nome="${escapar(m.nomeImpressora)}">Solicitar</button>
                </div>
            </article>`;
    }

    async function carregar() {
        const params = new URLSearchParams();
        if (campoBusca.value.trim()) params.set('q', campoBusca.value.trim());
        if (campoRaio.value) params.set('raioKm', campoRaio.value);

        try {
            const dados = await Api.chamar('GET', `/hub/inicio?${params}`);
            const veProjetos = dados.tipoLista === 'projetos';

            document.getElementById('titulo-inicio').textContent =
                veProjetos ? 'Encontre o projeto ideal' : 'Encontre a máquina ideal';
            document.getElementById('subtitulo-inicio').textContent = veProjetos
                ? 'Conecte-se com pessoas, empresas e laboratórios que precisam do que você possui.'
                : 'Encontre impressoras 3D disponíveis perto de você.';
            document.getElementById('aviso-localizacao').hidden = dados.origem.temPonto;

            contador.textContent = `(${dados.itens.length})`;
            lista.innerHTML = dados.itens.length
                ? dados.itens.map(veProjetos ? cartaoProjeto : cartaoMaquina).join('')
                : '<p>Nenhum resultado encontrado.</p>';
        } catch (err) {
            lista.innerHTML = `<p>${escapar(err.message)}</p>`;
        }
    }

    // Busca no servidor depois que a pessoa para de digitar
    let espera;
    campoBusca.addEventListener('input', () => {
        clearTimeout(espera);
        espera = setTimeout(carregar, 350);
    });
    campoRaio.addEventListener('change', carregar);

    botaoFiltros.addEventListener('click', () => {
        painelFiltros.hidden = !painelFiltros.hidden;
        botaoFiltros.setAttribute('aria-expanded', String(!painelFiltros.hidden));
    });

    // "Solicitar"/"Oferecer impressão" abre o pop-up; "Detalhes" da máquina mostra a descrição
    // (o "Detalhes" do projeto é um link para a página do projeto)
    lista.addEventListener('click', (e) => {
        const conectar = e.target.closest('[data-conectar]');
        if (conectar) {
            abrirSolicitacao(conectar.dataset.conectar, conectar.dataset.id, conectar.dataset.nome);
            return;
        }
        const botao = e.target.closest('[data-ver-descricao]');
        if (!botao) return;
        const descricao = botao.closest('.card-projeto').querySelector('.card-descricao');
        descricao.hidden = !descricao.hidden;
        botao.textContent = descricao.hidden ? 'Detalhes' : 'Fechar';
    });

    // ---------- pop-up de solicitação de conexão ----------
    // alvo = 'maquina' (quem tem projeto pede uma máquina) ou 'projeto' (quem tem máquina oferece impressão)
    const fundo = document.getElementById('fundo-conexao');
    const selecao = document.getElementById('meu-item');
    const campoMensagem = document.getElementById('mensagem-conexao');
    const avisoSemItens = document.getElementById('sem-itens');
    const camposConexao = document.getElementById('campos-conexao');
    const botaoEnviar = document.getElementById('enviar-conexao');
    let alvoAtual = null;

    async function abrirSolicitacao(alvo, id, nome) {
        alvoAtual = { alvo, id };
        const pedeMaquina = alvo === 'maquina';
        document.getElementById('titulo-conexao').textContent = pedeMaquina ? 'Solicitar máquina' : 'Oferecer impressão';
        document.getElementById('texto-conexao').textContent = pedeMaquina
            ? `Escolha qual dos seus projetos você quer imprimir na "${nome}".`
            : `Escolha qual das suas máquinas você oferece para o projeto "${nome}".`;
        document.getElementById('rotulo-meu-item').textContent = pedeMaquina ? 'Meu projeto' : 'Minha máquina';
        campoMensagem.value = '';
        selecao.innerHTML = '<option>Carregando...</option>';
        avisoSemItens.hidden = true;
        camposConexao.hidden = false;
        botaoEnviar.hidden = false;
        fundo.classList.add('aberto');

        try {
            // só projetos em andamento / máquinas disponíveis podem ser usados
            const itens = pedeMaquina
                ? (await Api.chamar('GET', '/projetos/meus')).projetos
                    .filter((p) => p.status === 'em_andamento')
                    .map((p) => ({ id: p.id, nome: p.tituloProjeto }))
                : (await Api.chamar('GET', '/maquinas/minhas')).maquinas
                    .filter((m) => m.disponivel)
                    .map((m) => ({ id: m.id, nome: m.nomeImpressora }));

            selecao.innerHTML = itens
                .map((i) => `<option value="${escapar(i.id)}">${escapar(i.nome)}</option>`).join('');

            const semItens = itens.length === 0;
            avisoSemItens.hidden = !semItens;
            avisoSemItens.querySelector('a').href = pedeMaquina
                ? '/frontend/src/html/hub_digital/projeto/cadastrar-projeto/'
                : '/frontend/src/html/hub_digital/maquinas/cadastrar-maquina/';
            camposConexao.hidden = semItens;
            botaoEnviar.hidden = semItens;
        } catch (err) {
            fecharSolicitacao();
            alert(err.message);
        }
    }

    function fecharSolicitacao() {
        fundo.classList.remove('aberto');
        alvoAtual = null;
    }

    document.getElementById('cancelar-conexao').addEventListener('click', fecharSolicitacao);
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharSolicitacao(); });

    botaoEnviar.addEventListener('click', async () => {
        if (!alvoAtual || !selecao.value) return;
        const corpo = alvoAtual.alvo === 'maquina'
            ? { maquinaId: alvoAtual.id, projetoId: selecao.value }
            : { maquinaId: selecao.value, projetoId: alvoAtual.id };
        corpo.mensagem = campoMensagem.value.trim();

        botaoEnviar.disabled = true;
        try {
            await Api.chamar('POST', '/conexoes', corpo);
            fecharSolicitacao();
            alert('Solicitação enviada! Acompanhe a resposta na página Conexões.');
        } catch (err) {
            alert(err.message);
        } finally {
            botaoEnviar.disabled = false;
        }
    });

    carregar();
});
