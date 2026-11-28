const projetosRepository = require('../../shared/repositories/projetos.repository');
const { obterTipo } = require('../config/tipos.config');
const { erro, textoPreenchido } = require('../../shared/erros');
const { resolverLocal, separarLocalizacao } = require('../../shared/localizacao');

const STATUS = ['em_andamento', 'concluido', 'paralisado'];

function montarProjeto(projeto) {
    const tipo = obterTipo(projeto.fornece);
    return {
        id: projeto.id,
        tituloProjeto: projeto.tituloProjeto || '',
        imagemProjeto: projeto.imagemProjeto || '',
        quantidadePecas: projeto.quantidadePecas || '',
        localizacao: projeto.localizacao || '',
        // separados para preencher o formulário de edição
        cidade: projeto.cidade ?? separarLocalizacao(projeto.localizacao).cidade,
        estado: projeto.estado ?? separarLocalizacao(projeto.localizacao).estado,
        prazo: projeto.prazo || '',
        semPrazo: Boolean(projeto.semPrazo),
        tipoPeca: projeto.tipoPeca || '',
        dimensoes: projeto.dimensoes || '',
        materiais: projeto.materiais || '',
        arquivo: projeto.arquivo || '',
        descricao: projeto.descricao || '',
        urgencia: projeto.urgencia || '',
        disponibilidade: projeto.disponibilidade || '',
        status: projeto.status || 'em_andamento',
        usuarioId: projeto.usuarioId ?? null,
        fornece: tipo.fornece,

        banner: {
            tituloProjeto: projeto.tituloProjeto || '',
            imagemProjeto: projeto.imagemProjeto || '',
        },
    };
}

async function buscarDoUsuario(usuarioId, projetoId) {
    const projeto = await projetosRepository.buscarPorId(projetoId);
    if (!projeto) throw erro(404, 'Projeto não encontrado');
    if (projeto.usuarioId !== usuarioId) throw erro(403, 'Você só pode alterar os seus projetos');
    return projeto;
}

async function obter(projetoId) {
    const projeto = await projetosRepository.buscarPorId(projetoId);
    if (!projeto) throw erro(404, 'Projeto não encontrado');
    return montarProjeto(projeto);
}

async function listarMeus(usuarioId) {
    const projetos = await projetosRepository.listarPorUsuario(usuarioId);
    return projetos.map(montarProjeto);
}

async function atualizar(usuarioId, projetoId, dados, imagem, arquivo) {
    await buscarDoUsuario(usuarioId, projetoId);
    if (dados === null || typeof dados !== 'object' || Array.isArray(dados)) {
        throw erro(400, 'Dados inválidos');
    }

    const campos = {};
    if (dados.tituloProjeto !== undefined) {
        if (!textoPreenchido(dados.tituloProjeto, 3)) {
            throw erro(400, 'Título inválido');
        }
        campos.tituloProjeto = dados.tituloProjeto.trim();
    }

    if (imagem) {
        campos.imagemProjeto = `/uploads/projetos/${imagem.filename}`;
    }

    if (dados.quantidadePecas !== undefined) {
        const quantidade = Number(dados.quantidadePecas);
        if (!Number.isInteger(quantidade) || quantidade <= 0) {
            throw erro(400, 'Quantidade de peças inválida');
        }
        campos.quantidadePecas = quantidade;
    }

    if (dados.cidade !== undefined || dados.estado !== undefined) {
        campos.local = await resolverLocal({ cidade: dados.cidade, estado: dados.estado });
    } else if (dados.localizacao !== undefined) {
        if (typeof dados.localizacao !== 'string') throw erro(400, 'Localização inválida');
        campos.local = await resolverLocal({ texto: dados.localizacao });
    }

    if (dados.descricao !== undefined) {
        if (typeof dados.descricao !== 'string' || dados.descricao.trim().length > 1000) {
            throw erro(400, 'Descrição inválida (máximo de 1000 caracteres)');
        }
        campos.descricao = dados.descricao.trim();
    }

    if (dados.tipoPeca !== undefined) {
        if (!textoPreenchido(dados.tipoPeca, 2)) {
            throw erro(400, 'Tipo de peça inválido');
        }
        campos.tipoPeca = dados.tipoPeca.trim();
    }

    if (dados.dimensoes !== undefined) {
        if (typeof dados.dimensoes !== 'string' || dados.dimensoes.length > 100) {
            throw erro(400, 'Dimensões inválidas');
        }
        campos.dimensoes = dados.dimensoes.trim();
    }

    if (dados.semPrazo !== undefined) {
        campos.semPrazo = dados.semPrazo === true || dados.semPrazo === 'true';
        if (campos.semPrazo) campos.prazo = '';
    }

    if (dados.prazo !== undefined && !campos.semPrazo) {
        if (typeof dados.prazo !== 'string') {
            throw erro(400, 'Prazo inválido');
        }
        campos.prazo = dados.prazo.trim();
    }

    if (dados.materiais !== undefined) {
        if (typeof dados.materiais !== 'string' || dados.materiais.trim().length > 1000) {
            throw erro(400, 'Materiais inválidos');
        }
        campos.materiais = dados.materiais.trim();
    }

    if (dados.urgencia !== undefined) campos.urgencia = String(dados.urgencia);
    if (dados.disponibilidade !== undefined) campos.disponibilidade = String(dados.disponibilidade);

    if (dados.status !== undefined) {
        if (!STATUS.includes(dados.status)) throw erro(400, 'Status inválido');
        campos.status = dados.status;
    }

    if (arquivo) {
        campos.arquivo = `/uploads/projetos/${arquivo.filename}`;
    }

    if (Object.keys(campos).length === 0) {
        throw erro(400, 'Nenhum campo para atualizar');
    }

    const projetoAtualizado = await projetosRepository.atualizar(projetoId, campos);
    if (!projetoAtualizado) {
        throw erro(404, 'Projeto não encontrado');
    }
    return montarProjeto(projetoAtualizado);
}

async function remover(usuarioId, projetoId) {
    await buscarDoUsuario(usuarioId, projetoId);
    await projetosRepository.remover(projetoId);
}

module.exports = { obter, listarMeus, atualizar, remover, montarProjeto };
