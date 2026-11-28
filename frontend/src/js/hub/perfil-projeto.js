// Detalhes de um projeto: abre com ?id=<id do projeto>.
// Qualquer usuário logado pode ver (quem tem máquina procura projetos para imprimir);
// o botão "Editar projeto" aparece só para o dono.
document.addEventListener('DOMContentLoaded', async () => {
    const id = new URLSearchParams(location.search).get('id');
    const $ = (idElemento) => document.getElementById(idElemento);
    const texto = (idElemento, valor) => { const el = $(idElemento); if (el) el.textContent = valor; };

    if (!id) {
        location.href = '/frontend/src/html/hub_digital/maquinas/inicio-hub/';
        return;
    }

    try {
        const { projeto } = await Api.chamar('GET', `/projetos/${encodeURIComponent(id)}`);
        document.title = `Amplia + | ${projeto.tituloProjeto}`;

        if (projeto.imagemProjeto) {
            $('imagem-projeto').src = projeto.imagemProjeto;
            $('imagem-projeto').hidden = false;
            $('icone-projeto').hidden = true;
        }

        texto('titulo-projeto', projeto.tituloProjeto);
        texto('quantidade-pecas', projeto.quantidadePecas || '—');
        texto('localizacao', projeto.localizacao || '—');
        texto('prazo', projeto.semPrazo || !projeto.prazo
            ? 'Sem prazo'
            : new Date(`${projeto.prazo}T00:00`).toLocaleDateString('pt-BR'));
        texto('tipo-peca', projeto.tipoPeca || '—');
        texto('texto-dimensoes', projeto.dimensoes ? `${projeto.dimensoes} mm` : 'Não informadas');
        texto('materiais', projeto.materiais || '—');
        texto('descricao-projeto', projeto.descricao || 'Sem descrição.');

        const link = $('link-arquivo');
        if (projeto.arquivo) {
            link.href = projeto.arquivo;
        } else {
            link.replaceWith(Object.assign(document.createElement('span'), { textContent: 'Nenhum arquivo anexado' }));
        }

        const usuario = JSON.parse(sessionStorage.getItem('usuario') || '{}');
        if (String(projeto.usuarioId) === String(usuario.id)) {
            const editar = $('btn-editar-projeto');
            editar.href = `../editar-projetos/?id=${encodeURIComponent(projeto.id)}`;
            editar.hidden = false;
        }
    } catch (err) {
        alert(err.message);
        history.length > 1 ? history.back() : (location.href = '/frontend/src/html/hub_digital/maquinas/inicio-hub/');
    }
});
