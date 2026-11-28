// Página "Minhas máquinas": lista as máquinas do usuário e permite desativar/reativar.
document.addEventListener('DOMContentLoaded', () => {
    const lista = document.getElementById('lista-maquinas');
    const fundo = document.getElementById('fundo-modal');
    const { escapar } = Api;
    let maquinaParaDesativar = null;

    function cartao(m) {
        const classe = m.disponivel ? 'disponivel' : 'indisponivel';
        const foto = m.imagemUrl
            ? `<img src="${escapar(m.imagemUrl)}" alt="Foto da ${escapar(m.nomeImpressora)}">`
            : '<i class="bi bi-printer-fill" aria-hidden="true"></i>';
        const tipo = [m.marca, m.modelo].filter(Boolean).join(' ') || 'Impressora 3D';
        const materiais = m.materiais.length ? ` · ${m.materiais.map(escapar).join(', ')}` : '';

        return `
            <article class="card-maquina ${classe}" data-id="${escapar(m.id)}">
                <div class="foto-maquina">${foto}</div>
                <div class="info-maquina">
                    <h3>${escapar(m.nomeImpressora)}</h3>
                    <p class="tipo-maquina">${escapar(tipo)}${materiais}</p>
                    <div class="meta">
                        <span><i class="bi bi-geo-alt-fill"></i><span class="local">${escapar(m.localizacao || 'Sem localização')}</span></span>
                    </div>
                    <span class="selo ${m.disponivel ? '' : 'indisponivel'}">${m.disponivel ? 'Disponível' : 'Indisponível'}</span>
                </div>
                <div class="acoes-maquina">
                    <a href="../editar-maquina/?id=${encodeURIComponent(m.id)}">Editar</a>
                    <button type="button" class="${m.disponivel ? 'abrir-modal' : 'reativar'}">${m.disponivel ? 'Desativar' : 'Reativar'}</button>
                </div>
            </article>`;
    }

    async function carregar() {
        try {
            const { maquinas } = await Api.chamar('GET', '/maquinas/minhas');
            const disponiveis = maquinas.filter((m) => m.disponivel).length;

            document.getElementById('qtd-todos').textContent = `(${maquinas.length})`;
            document.getElementById('qtd-disponivel').textContent = `(${disponiveis})`;
            document.getElementById('qtd-indisponivel').textContent = `(${maquinas.length - disponiveis})`;

            lista.innerHTML = maquinas.length
                ? maquinas.map(cartao).join('')
                : '<p>Você ainda não cadastrou nenhuma máquina.</p>';
        } catch (err) {
            lista.innerHTML = `<p>${escapar(err.message)}</p>`;
        }
    }

    async function mudarDisponibilidade(id, disponivel) {
        try {
            await Api.chamar('PUT', `/maquinas/${encodeURIComponent(id)}`, { disponivel });
            await carregar();
        } catch (err) {
            alert(err.message);
        }
    }

    // Os cards são recriados a cada carregamento, então o clique é tratado na lista.
    lista.addEventListener('click', (e) => {
        const card = e.target.closest('.card-maquina');
        if (!card) return;
        if (e.target.closest('.abrir-modal')) {
            maquinaParaDesativar = card.dataset.id;
            fundo.classList.add('aberto');
        } else if (e.target.closest('.reativar')) {
            mudarDisponibilidade(card.dataset.id, true);
        }
    });

    const fechar = () => {
        fundo.classList.remove('aberto');
        maquinaParaDesativar = null;
    };
    document.getElementById('cancelar').addEventListener('click', fechar);
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(); });
    document.getElementById('confirmar').addEventListener('click', () => {
        const id = maquinaParaDesativar;
        fechar();
        if (id) mudarDisponibilidade(id, false);
    });

    carregar();
});
