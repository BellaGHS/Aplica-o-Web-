// Página "Meus projetos": lista os projetos do usuário, filtra por status e permite apagar.
document.addEventListener('DOMContentLoaded', () => {
    const lista = document.getElementById('lista-projetos');
    const abas = [...document.querySelectorAll('.tabs .tab')];
    const fundo = document.getElementById('fundo-modal');
    const { escapar } = Api;

    const STATUS = {
        em_andamento: { rotulo: 'Em andamento', classe: 'status-andamento' },
        concluido: { rotulo: 'Concluído', classe: 'status-concluido' },
        paralisado: { rotulo: 'Paralisado', classe: 'status-paralisado' },
    };

    let projetos = [];
    let filtro = '';
    let projetoParaApagar = null;

    // Siglas para a miniatura quando o projeto não tem imagem (ex.: "Órtese de braço" -> "OB")
    const sigla = (titulo) => titulo.split(/\s+/).filter((p) => p.length > 2).slice(0, 2)
        .map((p) => p[0].toUpperCase()).join('') || '?';

    function item(p) {
        const status = STATUS[p.status] || STATUS.em_andamento;
        const miniatura = p.imagemProjeto
            ? `<img src="${escapar(p.imagemProjeto)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:12px">`
            : `<strong class="project-acronym" style="margin:0;font-size:1.8rem">${escapar(sigla(p.tituloProjeto))}</strong>`;

        return `
            <article class="project-item" data-id="${escapar(p.id)}">
                <div class="project-thumb">${miniatura}</div>
                <div class="project-info">
                    <h2>${escapar(p.tituloProjeto)}</h2>
                    <p class="project-acronym">${escapar(p.quantidadePecas)} peça(s) · ${escapar(p.tipoPeca || 'tipo não informado')}</p>
                    <span class="project-location"><i class="bi bi-geo-alt-fill"></i>${escapar(p.localizacao || 'Sem localização')}</span>
                    <span class="status-badge ${status.classe}">${status.rotulo}</span>
                </div>
                <div class="project-actions">
                    <label class="visually-hidden" for="status-${escapar(p.id)}">Status</label>
                    <select class="form-select mudar-status" id="status-${escapar(p.id)}">
                        ${Object.entries(STATUS).map(([valor, s]) =>
                            `<option value="${valor}" ${valor === p.status ? 'selected' : ''}>${s.rotulo}</option>`).join('')}
                    </select>
                    <a class="action-btn text-center text-decoration-none" href="../editar-projetos/?id=${encodeURIComponent(p.id)}">Editar</a>
                    <a class="action-btn text-center text-decoration-none" href="../perfil-projeto/?id=${encodeURIComponent(p.id)}">Ver</a>
                    <button type="button" class="action-btn apagar">Apagar</button>
                </div>
            </article>`;
    }

    function desenhar() {
        abas.forEach((aba) => {
            const status = aba.dataset.status;
            const qtd = status ? projetos.filter((p) => p.status === status).length : projetos.length;
            aba.querySelector('span').textContent = `(${qtd})`;
            aba.classList.toggle('active', status === filtro);
        });

        const visiveis = filtro ? projetos.filter((p) => p.status === filtro) : projetos;
        lista.classList.toggle('empty-state', visiveis.length === 0);
        lista.innerHTML = visiveis.length
            ? visiveis.map(item).join('')
            : '<p>Sem projetos no momento</p>';
    }

    async function carregar() {
        try {
            ({ projetos } = await Api.chamar('GET', '/projetos/meus'));
            desenhar();
        } catch (err) {
            lista.innerHTML = `<p>${escapar(err.message)}</p>`;
        }
    }

    abas.forEach((aba) => aba.addEventListener('click', () => {
        filtro = aba.dataset.status;
        desenhar();
    }));

    lista.addEventListener('change', async (e) => {
        if (!e.target.matches('.mudar-status')) return;
        const id = e.target.closest('.project-item').dataset.id;
        try {
            await Api.chamar('PUT', `/projetos/${encodeURIComponent(id)}`, { status: e.target.value });
            await carregar();
        } catch (err) {
            alert(err.message);
        }
    });

    lista.addEventListener('click', (e) => {
        if (!e.target.closest('.apagar')) return;
        projetoParaApagar = e.target.closest('.project-item').dataset.id;
        fundo.classList.add('aberto');
    });

    const fechar = () => {
        fundo.classList.remove('aberto');
        projetoParaApagar = null;
    };
    document.getElementById('cancelar').addEventListener('click', fechar);
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(); });
    document.getElementById('confirmar').addEventListener('click', async () => {
        const id = projetoParaApagar;
        fechar();
        if (!id) return;
        try {
            await Api.chamar('DELETE', `/projetos/${encodeURIComponent(id)}`);
            await carregar();
        } catch (err) {
            alert(err.message);
        }
    });

    carregar();
});
