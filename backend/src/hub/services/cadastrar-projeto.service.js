const projetosRepository = require('../../shared/repositories/projetos.repository');
const usuariosRepository = require('../../shared/repositories/usuarios.repository');
const { erro, textoPreenchido } = require('../../shared/erros');
const { resolverLocal } = require('../../shared/localizacao');

async function cadastrar(usuarioId, dados, imagem, arquivo) {
    const usuario = await usuariosRepository.buscarPorId(usuarioId);

    if (!usuario) {
        throw erro(404, 'Usuário não encontrado');
    }
    if (usuario.fornece !== 'projeto') {
        throw erro(403, 'Usuário não pode cadastrar projetos');
    }
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        throw erro(400, 'Dados inválidos');
    }
    if (!textoPreenchido(dados.tituloProjeto, 3)) {
        throw erro(400, 'Nome do projeto é inválido');
    }
    const quantidade = Number(dados.quantidadePecas);
    if (!Number.isInteger(quantidade) || quantidade <= 0) {
        throw erro(400, 'Quantidade de peças inválida');
    }
    if (!textoPreenchido(dados.tipoPeca)) {
        throw erro(400, 'Selecione pelo menos um tipo de peça');
    }
    if (typeof dados.descricao !== 'string' || dados.descricao.length > 1000) {
        throw erro(400, 'Descrição inválida');
    }
    if (dados.dimensoes && dados.dimensoes.length > 100) {
        throw erro(400, 'Dimensões inválidas');
    }
    if (dados.materiais && dados.materiais.length > 300) {
        throw erro(400, 'Materiais inválidos');
    }

    // Aceita "cidade" + "estado" separados ou "localizacao" = "Cidade - UF".
    // A cidade precisa existir no banco do IBGE para calcularmos a distância.
    const local = await resolverLocal(
        dados.cidade !== undefined || dados.estado !== undefined
            ? { cidade: dados.cidade, estado: dados.estado }
            : { texto: dados.localizacao },
        { exigirUf: true }
    );

    const semPrazo = dados.semPrazo === true || dados.semPrazo === 'true';

    const campos = {
        usuarioId,
        tituloProjeto: dados.tituloProjeto.trim(),
        quantidadePecas: quantidade,
        tipoPeca: dados.tipoPeca.trim(),
        materiais: dados.materiais || '',
        descricao: dados.descricao.trim(),
        local,
        dimensoes: dados.dimensoes || '',
        prazo: semPrazo ? '' : (dados.prazo || ''),
        semPrazo,
        disponibilidade: dados.disponibilidade || '',
        urgencia: dados.urgencia || '',
        imagemProjeto: imagem ? `/uploads/projetos/${imagem.filename}` : '',
        arquivo: arquivo ? `/uploads/projetos/${arquivo.filename}` : '',
        fornece: usuario.fornece,
    };

    return projetosRepository.salvar(campos);
}

module.exports = { cadastrar };
