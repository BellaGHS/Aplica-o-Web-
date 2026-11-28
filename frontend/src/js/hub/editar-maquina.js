// Editar máquina: abre com ?id=<id da máquina>, preenche o formulário e salva com PUT.
document.addEventListener('DOMContentLoaded', async () => {
    const form = document.getElementById('form-editar-maquina');
    const id = new URLSearchParams(location.search).get('id');
    const voltar = () => { location.href = '../minhas-maquinas/'; };

    if (!form || !id) {
        voltar();
        return;
    }

    const campo = (nome) => form.elements[nome];
    const marcar = (nome, valores) => form.querySelectorAll(`input[name="${nome}"]`)
        .forEach((caixa) => { caixa.checked = valores.includes(caixa.value); });

    // 1. Carrega a máquina e confere se é do usuário logado
    try {
        const { maquina } = await Api.chamar('GET', `/maquinas/${encodeURIComponent(id)}`);
        const usuario = JSON.parse(sessionStorage.getItem('usuario') || '{}');
        if (String(maquina.usuarioId) !== String(usuario.id)) {
            alert('Você só pode editar as suas máquinas.');
            voltar();
            return;
        }

        const [cidade, estado] = maquina.localizacao.split(' - ');
        campo('nome_impressora').value = maquina.nomeImpressora;
        campo('marca').value = maquina.marca;
        campo('modelo').value = maquina.modelo;
        campo('cidade').value = cidade || '';
        campo('estado').value = estado || '';
        campo('descricao').value = maquina.descricao;
        marcar('materiais', maquina.materiais);
        marcar('disponibilidade', [maquina.disponivel ? 'disponivel' : 'indisponivel']);

        // mostra a foto atual acima do botão de imagem
        if (maquina.imagemUrl) {
            const foto = document.createElement('img');
            foto.src = maquina.imagemUrl;
            foto.alt = 'Foto atual da máquina';
            foto.style.cssText = 'display:block;max-width:160px;max-height:120px;margin:0 0 8px;border-radius:8px;object-fit:cover';
            form.querySelector('.upload-imagem').before(foto);
        }
    } catch (err) {
        alert(err.message);
        voltar();
        return;
    }

    // 2. Salva
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dados = new FormData(form);

        if (!dados.get('nome_impressora') || !dados.get('cidade') || !dados.get('estado') || !dados.get('disponibilidade')) {
            alert('Preencha o nome, a cidade, o estado e a disponibilidade');
            return;
        }

        const envio = new FormData();
        envio.append('nomeImpressora', dados.get('nome_impressora').trim());
        envio.append('marca', (dados.get('marca') || '').trim());
        envio.append('modelo', (dados.get('modelo') || '').trim());
        const materiais = dados.getAll('materiais');
        if (materiais.length) materiais.forEach((m) => envio.append('materiais', m));
        else envio.append('materiais', ''); // nenhum marcado = limpa a lista
        envio.append('cidade', dados.get('cidade').trim());
        envio.append('estado', dados.get('estado'));
        envio.append('disponibilidade', dados.get('disponibilidade'));
        envio.append('descricao', (dados.get('descricao') || '').trim());

        const imagem = dados.get('imagem');
        if (imagem && imagem.size > 0) envio.append('imagem', imagem);

        const botao = form.querySelector('button[type="submit"]');
        botao.disabled = true;
        try {
            await Api.chamar('PUT', `/maquinas/${encodeURIComponent(id)}`, envio);
            alert('Máquina atualizada com sucesso!');
            voltar();
        } catch (err) {
            alert(err.message);
        } finally {
            botao.disabled = false;
        }
    });
});
