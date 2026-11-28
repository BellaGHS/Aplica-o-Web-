// Versão em memória (usada nos testes). Mesmas funções da versão Neo4j.
const usuarios = require('./usuarios.memoria');

const maquinas = [];
let proximoId = 1;

function aplicarLocal(dados) {
    const { local, ...resto } = dados;
    if (local !== undefined) resto.localizacao = local.texto;
    return resto;
}

function salvar(dados) {
    const nova = { id: proximoId++, criadoEm: new Date().toISOString(), ...aplicarLocal(dados) };
    maquinas.push(nova);
    return nova;
}

const buscarPorId = (id) => maquinas.find((m) => m.id === Number(id));

function atualizar(id, dados) {
    const maquina = buscarPorId(id);
    if (!maquina) return null;
    Object.assign(maquina, aplicarLocal(dados));
    return maquina;
}

function remover(id) {
    const i = maquinas.findIndex((m) => m.id === Number(id));
    if (i === -1) return false;
    maquinas.splice(i, 1);
    return true;
}

const listarPorUsuario = (usuarioId) =>
    maquinas.filter((m) => m.usuarioId === usuarioId).reverse();

function listarProximas({ usuarioId, busca, limite = 50 }) {
    return maquinas
        .filter((m) => m.usuarioId !== usuarioId && m.disponivel)
        .filter((m) => !busca || `${m.nomeImpressora} ${m.marca} ${m.modelo} ${m.descricao}`.toLowerCase().includes(busca))
        .slice(0, limite)
        .map((m) => {
            const dono = usuarios.buscarPorId(m.usuarioId);
            return { ...m, distanciaKm: null, dono: dono ? { id: dono.id, nome: dono.nomeExibicao || dono.nome } : null };
        });
}

function limpar() {
    maquinas.length = 0;
    proximoId = 1;
}

module.exports = { salvar, buscarPorId, atualizar, remover, listarPorUsuario, listarProximas, limpar };
