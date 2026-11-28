document.addEventListener('DOMContentLoaded', () => {
    const form = document.querySelector('.form-maquina');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault(); // não deixa o formulário recarregar a página

        const dados = new FormData(form); // lê os campos pelo atributo name

        if (!dados.get('nome_impressora') || !dados.get('cidade') || !dados.get('estado') || !dados.get('disponibilidade')) {
            alert('Preencha o nome, a cidade, o estado e a disponibilidade');
            return;
        }

        // Monta o envio com os nomes que a API espera
        const envio = new FormData();
        envio.append('nomeImpressora', dados.get('nome_impressora').trim());
        envio.append('marca', (dados.get('marca') || '').trim());
        envio.append('modelo', (dados.get('modelo') || '').trim());
        dados.getAll('materiais').forEach((material) => envio.append('materiais', material));
        envio.append('cidade', dados.get('cidade').trim());
        envio.append('estado', dados.get('estado'));
        envio.append('disponibilidade', dados.get('disponibilidade'));
        envio.append('descricao', (dados.get('descricao') || '').trim());

        const imagem = dados.get('imagem');
        if (imagem && imagem.size > 0) envio.append('imagem', imagem);

        const botao = form.querySelector('button[type="submit"]');
        if (botao) botao.disabled = true;

        try {
            await Api.chamar('POST', '/maquinas', envio);
            alert('Máquina cadastrada com sucesso!');
            window.location.href = '../minhas-maquinas/';
        } catch (err) {
            alert(err.message);
        } finally {
            if (botao) botao.disabled = false;
        }
    });
});
