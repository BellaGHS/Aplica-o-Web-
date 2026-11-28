// Editar projeto: abre com ?id=<id do projeto>, preenche o formulário e salva com PUT.
document.addEventListener('DOMContentLoaded', async () => {
    const form = document.getElementById('form-editar-projeto');
    const id = new URLSearchParams(location.search).get('id');
    const voltar = () => { location.href = '../meus-projetos/'; };

    if (!form || !id) {
        voltar();
        return;
    }

    const campo = (nome) => form.elements[nome];
    const caixas = (nome) => [...form.querySelectorAll(`input[name="${nome}"]`)];
    const marcar = (nome, valores) => caixas(nome).forEach((c) => { c.checked = valores.includes(c.value); });
    const lista = (texto) => String(texto || '').split(',').map((s) => s.trim()).filter(Boolean);

    // 1. Carrega o projeto e confere se é do usuário logado
    try {
        const { projeto } = await Api.chamar('GET', `/projetos/${encodeURIComponent(id)}`);
        const usuario = JSON.parse(sessionStorage.getItem('usuario') || '{}');
        if (String(projeto.usuarioId) !== String(usuario.id)) {
            alert('Você só pode editar os seus projetos.');
            voltar();
            return;
        }

        campo('nome_projeto').value = projeto.tituloProjeto;
        campo('quantidade').value = projeto.quantidadePecas;
        campo('descricao').value = projeto.descricao;
        campo('cidade').value = projeto.cidade || '';
        campo('estado').value = projeto.estado || '';

        // tipo de peça: o que não for uma das opções vai para "Outro"
        const conhecidos = caixas('tipo_peca').map((c) => c.value);
        const tipos = lista(projeto.tipoPeca).map((t) => t.toLowerCase());
        const outros = tipos.filter((t) => !conhecidos.includes(t));
        marcar('tipo_peca', outros.length ? [...tipos, 'outro'] : tipos);
        if (outros.length) campo('tipo_peca_outro').value = outros.join(', ');

        marcar('materiais', lista(projeto.materiais));
        marcar('disponibilidade', [projeto.disponibilidade]);
        marcar('urgencia', [projeto.urgencia]);

        const medidas = projeto.dimensoes.match(/[\d.,]+/g);
        if (medidas && medidas.length >= 3) {
            ['comprimento', 'largura', 'altura'].forEach((nome, i) => {
                campo(nome).value = medidas[i].replace(',', '.');
            });
        } else {
            campo('sem_dimensoes').checked = true;
        }

        campo('sem_prazo').checked = projeto.semPrazo;
        if (projeto.prazo) campo('prazo').value = projeto.prazo;

        if (projeto.arquivo) {
            document.getElementById('arquivo-atual').textContent =
                `Arquivo atual: ${projeto.arquivo.split('/').pop()} (escolha outro só se quiser trocar)`;
        }
    } catch (err) {
        alert(err.message);
        voltar();
        return;
    }

    // 2. Salva (mesmos nomes usados no cadastro de projeto)
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dados = new FormData(form);

        const outroTipo = (dados.get('tipo_peca_outro') || '').trim();
        const tipoPeca = dados.getAll('tipo_peca')
            .map((t) => (t === 'outro' && outroTipo ? outroTipo : t));

        const [c, l, a] = ['comprimento', 'largura', 'altura'].map((n) => dados.get(n));
        const semDimensoes = dados.get('sem_dimensoes') === '1';
        const dimensoes = semDimensoes || !(c && l && a) ? '' : `${c} x ${l} x ${a}`;
        const semPrazo = dados.get('sem_prazo') === '1';

        const envio = new FormData();
        envio.append('tituloProjeto', (dados.get('nome_projeto') || '').trim());
        envio.append('quantidadePecas', (dados.get('quantidade') || '').trim());
        envio.append('tipoPeca', tipoPeca.join(', '));
        envio.append('materiais', dados.getAll('materiais').join(', '));
        envio.append('descricao', (dados.get('descricao') || '').trim());
        envio.append('cidade', (dados.get('cidade') || '').trim());
        envio.append('estado', (dados.get('estado') || '').trim());
        envio.append('dimensoes', dimensoes);
        envio.append('semPrazo', String(semPrazo));
        if (!semPrazo) envio.append('prazo', dados.get('prazo') || '');
        if (dados.get('urgencia')) envio.append('urgencia', dados.get('urgencia'));
        if (dados.get('disponibilidade')) envio.append('disponibilidade', dados.get('disponibilidade'));

        const arquivo = dados.get('arquivo');
        if (arquivo && arquivo.size > 0) envio.append('arquivo', arquivo);

        const botao = form.querySelector('button[type="submit"]');
        botao.disabled = true;
        try {
            await Api.chamar('PUT', `/projetos/${encodeURIComponent(id)}`, envio);
            alert('Projeto atualizado com sucesso!');
            voltar();
        } catch (err) {
            alert(err.message);
        } finally {
            botao.disabled = false;
        }
    });
});
