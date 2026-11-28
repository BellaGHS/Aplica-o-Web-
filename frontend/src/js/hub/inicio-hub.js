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
                <a class="btn-detalhes" href="/frontend/src/html/hub_digital/projeto/perfil-projeto/?id=${encodeURIComponent(p.id)}">Detalhes</a>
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
                <button type="button" class="btn-detalhes">Detalhes</button>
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

    // "Detalhes" mostra/esconde a descrição completa
    lista.addEventListener('click', (e) => {
        const botao = e.target.closest('button.btn-detalhes'); // projetos usam link, máquinas usam botão
        if (!botao) return;
        const descricao = botao.closest('.card-projeto').querySelector('.card-descricao');
        descricao.hidden = !descricao.hidden;
        botao.textContent = descricao.hidden ? 'Detalhes' : 'Fechar';
    });

    carregar();
});
