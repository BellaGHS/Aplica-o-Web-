const maquinasRepository = require('../../shared/repositories/maquinas.repository');
const usuariosRepository = require('../../shared/repositories/usuarios.repository');
const { erro, textoPreenchido } = require('../../shared/erros');
const { resolverLocal } = require('../../shared/localizacao');

// FormData com vários checkboxes chega como array; com um só, como texto; aceitamos "PLA, PETG" também.
function lerMateriais(valor) {
    const lista = (Array.isArray(valor) ? valor : String(valor ?? '').split(','))
        .map((m) => String(m).trim())
        .filter(Boolean);
    if (lista.length > 20 || lista.some((m) => m.length > 50)) throw erro(400, 'Materiais inválidos');
    return [...new Set(lista)];
}

// Aceita disponivel=true/false ou disponibilidade=disponivel/indisponivel (nome usado no formulário).
function lerDisponivel(dados) {
    if (dados.disponivel !== undefined) {
        if ([true, 'true'].includes(dados.disponivel)) return true;
        if ([false, 'false'].includes(dados.disponivel)) return false;
        throw erro(400, 'Disponibilidade inválida');
    }
    if (dados.disponibilidade !== undefined) {
        if (dados.disponibilidade === 'disponivel') return true;
        if (dados.disponibilidade === 'indisponivel') return false;
        throw erro(400, 'Disponibilidade inválida');
    }
    return undefined;
}

function textoOpcional(valor, nome, maximo) {
    if (typeof valor !== 'string' || valor.length > maximo) {
        throw erro(400, `${nome} inválido(a) (máximo de ${maximo} caracteres)`);
    }
    return valor.trim();
}

function montarMaquina(m) {
    return {
        id: m.id,
        nomeImpressora: m.nomeImpressora || '',
        marca: m.marca || '',
        modelo: m.modelo || '',
        materiais: m.materiais || [],
        descricao: m.descricao || '',
        disponivel: Boolean(m.disponivel),
        imagemUrl: m.imagemUrl || '',
        localizacao: m.localizacao || '',
        usuarioId: m.usuarioId ?? null,
    };
}

// Lê os campos enviados. "parcial" = edição (só valida o que veio).
async function lerCampos(dados, { parcial }) {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw erro(400, 'Dados inválidos');
    const campos = {};

    if (!parcial || dados.nomeImpressora !== undefined) {
        if (!textoPreenchido(dados.nomeImpressora, 2) || dados.nomeImpressora.length > 100) {
            throw erro(400, 'Nome da impressora inválido');
        }
        campos.nomeImpressora = dados.nomeImpressora.trim();
    }
    if (dados.marca !== undefined) campos.marca = textoOpcional(dados.marca, 'Marca', 100);
    if (dados.modelo !== undefined) campos.modelo = textoOpcional(dados.modelo, 'Modelo', 100);
    if (dados.descricao !== undefined) campos.descricao = textoOpcional(dados.descricao, 'Descrição', 1000);
    if (dados.materiais !== undefined) campos.materiais = lerMateriais(dados.materiais);

    const disponivel = lerDisponivel(dados);
    if (disponivel !== undefined) campos.disponivel = disponivel;
    else if (!parcial) throw erro(400, 'Informe se a máquina está disponível');

    if (!parcial || dados.cidade !== undefined || dados.estado !== undefined) {
        campos.local = await resolverLocal({ cidade: dados.cidade, estado: dados.estado }, { exigirUf: true });
    }
    return campos;
}

async function buscarDoUsuario(usuarioId, maquinaId) {
    const maquina = await maquinasRepository.buscarPorId(maquinaId);
    if (!maquina) throw erro(404, 'Máquina não encontrada');
    if (maquina.usuarioId !== usuarioId) throw erro(403, 'Você só pode alterar as suas máquinas');
    return maquina;
}

async function cadastrar(usuarioId, dados, imagem) {
    const usuario = await usuariosRepository.buscarPorId(usuarioId);
    if (!usuario) throw erro(404, 'Usuário não encontrado');
    if (usuario.fornece !== 'maquina') throw erro(403, 'Usuário não pode cadastrar máquinas');

    const campos = await lerCampos(dados, { parcial: false });
    const maquina = await maquinasRepository.salvar({
        marca: '', modelo: '', descricao: '', materiais: [],
        ...campos,
        imagemUrl: imagem ? `/uploads/maquinas/${imagem.filename}` : '',
        usuarioId,
    });
    return montarMaquina(maquina);
}

async function obter(maquinaId) {
    const maquina = await maquinasRepository.buscarPorId(maquinaId);
    if (!maquina) throw erro(404, 'Máquina não encontrada');
    return montarMaquina(maquina);
}

async function listarMinhas(usuarioId) {
    return (await maquinasRepository.listarPorUsuario(usuarioId)).map(montarMaquina);
}

async function atualizar(usuarioId, maquinaId, dados, imagem) {
    await buscarDoUsuario(usuarioId, maquinaId);
    const campos = await lerCampos(dados || {}, { parcial: true });
    if (imagem) campos.imagemUrl = `/uploads/maquinas/${imagem.filename}`;
    if (Object.keys(campos).length === 0) throw erro(400, 'Nenhum campo para atualizar');
    return montarMaquina(await maquinasRepository.atualizar(maquinaId, campos));
}

async function remover(usuarioId, maquinaId) {
    await buscarDoUsuario(usuarioId, maquinaId);
    await maquinasRepository.remover(maquinaId);
}

module.exports = { cadastrar, obter, listarMinhas, atualizar, remover, montarMaquina };
