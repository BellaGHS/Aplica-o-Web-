const { emailValido } = require('../../../../frontend/src/js/site/validacoes');
const usuarios = require('../../shared/repositories/usuarios.repository');
const { obterTipo } = require('../config/tipos.config');
const { erro, textoPreenchido } = require('../../shared/erros');
const { resolverLocal } = require('../../shared/localizacao');
const { apagarUpload } = require('../../shared/uploads');

function montarPerfil(usuario) {
    const tipo = obterTipo(usuario.fornece);

    return {
        id: usuario.id,
        nome: usuario.nome || '',
        email: usuario.email || '',
        telefone: usuario.telefone || '',
        localizacao: usuario.localizacao || '',
        sobre: usuario.sobre || '',
        razaoSocial: usuario.razaoSocial || '',
        nomeExibicao: usuario.nomeExibicao || '',
        fotoPerfil: usuario.fotoPerfil || '',
        fornece: tipo.fornece,

        banner: {
            titulo: usuario.nomeExibicao || usuario.nome,
            etiqueta: tipo.etiqueta,
            subtitulo: usuario.localizacao || '',
        },
        tema: {
            etiqueta: tipo.etiqueta,
            itemSingular: tipo.itemSingular,
            itemPlural: tipo.itemPlural,
            icone: tipo.icone,
            imagem: tipo.imagem,
            textos: tipo.textos,
            paginas: tipo.paginas,
            menu: tipo.menu,
        },
    };
}

async function obter(usuarioId) {
    const usuario = await usuarios.buscarPorId(usuarioId);
    if (!usuario) throw erro(404, 'Usuário não encontrado');
    return montarPerfil(usuario);
}

async function atualizar(usuarioId, dados, arquivo) {
    const usuario = await usuarios.buscarPorId(usuarioId);
    if (!usuario) throw erro(404, 'Usuário não encontrado');

    if (dados === null || typeof dados !== 'object' || Array.isArray(dados)) {
        throw erro(400, 'Dados inválidos');
    }

    const campos = {};

    if (dados.nome !== undefined) {
        if (!textoPreenchido(dados.nome, 3)) throw erro(400, 'Nome inválido');
        campos.nome = dados.nome.trim();
    }

    if (dados.email !== undefined) {
        if (!emailValido(dados.email ?? '')) throw erro(400, 'E-mail inválido');
        const email = dados.email.trim().toLowerCase();
        const dono = await usuarios.buscarPorEmail(email);
        if (dono && dono.id !== usuarioId) throw erro(409, 'E-mail já cadastrado');
        campos.email = email;
    }

    if (dados.telefone !== undefined) {
        if (!textoPreenchido(dados.telefone)) throw erro(400, 'Telefone obrigatório');
        campos.telefone = dados.telefone.trim();
    }

    // "Cidade - UF" (ex.: "Santos - SP") permite calcular a distância no início do hub.
    if (dados.localizacao !== undefined) {
        if (typeof dados.localizacao !== 'string') throw erro(400, 'Localização inválida');
        campos.local = await resolverLocal({ texto: dados.localizacao });
    }

    if (dados.sobre !== undefined) {
        if (typeof dados.sobre !== 'string' || dados.sobre.length > 1000) {
            throw erro(400, 'Texto "Sobre mim" inválido (máximo de 1000 caracteres)');
        }
        campos.sobre = dados.sobre.trim();
    }

    if (dados.nomeExibicao !== undefined) {
        // vazio é permitido: volta a mostrar o nome completo
        if (typeof dados.nomeExibicao !== 'string' || (dados.nomeExibicao.trim() && !textoPreenchido(dados.nomeExibicao, 2))) {
            throw erro(400, 'Nome de exibição inválido');
        }
        campos.nomeExibicao = dados.nomeExibicao.trim();
    }

    // Foto nova tem prioridade; "removerFoto" volta para o ícone padrão.
    if (arquivo) {
        campos.fotoPerfil = `/uploads/perfis/${arquivo.filename}`;
    } else if (dados.removerFoto === true || dados.removerFoto === 'true') {
        campos.fotoPerfil = '';
    }

    if (Object.keys(campos).length === 0) throw erro(400, 'Nenhum campo para atualizar');
    const fotoAntiga = usuario.fotoPerfil;
    const atualizado = await usuarios.atualizar(usuarioId, campos);

    // a foto antiga não é mais usada: apaga o arquivo
    if (campos.fotoPerfil !== undefined && fotoAntiga && fotoAntiga !== campos.fotoPerfil) {
        apagarUpload(fotoAntiga, 'perfis');
    }
    return montarPerfil(atualizado);
}

module.exports = { obter, atualizar };
