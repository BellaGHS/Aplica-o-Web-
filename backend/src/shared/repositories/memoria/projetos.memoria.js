// Versão em memória (usada nos testes). Mesmas funções da versão Neo4j.
const usuarios = require('./usuarios.memoria');

const projetos = [];
let proximoId = 1;

function aplicarLocal(dados) {
    const { local, ...resto } = dados;
    if (local !== undefined) resto.localizacao = local.texto;
    return resto;
}

function salvar(dados) {
    const novo = { id: proximoId++, status: 'em_andamento', criadoEm: new Date().toISOString(), ...aplicarLocal(dados) };
    projetos.push(novo);
    return novo;
}

const buscarPorId = (id) => projetos.find((p) => p.id === Number(id));

function atualizar(id, dados) {
    const projeto = buscarPorId(id);
    if (!projeto) return null;
    Object.assign(projeto, aplicarLocal(dados));
    return projeto;
}

function remover(id) {
    const i = projetos.findIndex((p) => p.id === Number(id));
    if (i === -1) return false;
    projetos.splice(i, 1);
    return true;
}

const listarPorUsuario = (usuarioId) =>
    projetos.filter((p) => p.usuarioId === usuarioId).reverse();

// Sem coordenadas em memória: distanciaKm sempre null.
function listarProximos({ usuarioId, busca, limite = 50 }) {
    return projetos
        .filter((p) => p.usuarioId !== usuarioId)
        .filter((p) => !busca || `${p.tituloProjeto} ${p.descricao}`.toLowerCase().includes(busca))
        .slice(0, limite)
        .map((p) => {
            const dono = usuarios.buscarPorId(p.usuarioId);
            return { ...p, distanciaKm: null, dono: dono ? { id: dono.id, nome: dono.nomeExibicao || dono.nome } : null };
        });
}

function limpar() {
    projetos.length = 0;
    proximoId = 1;
}

module.exports = { salvar, buscarPorId, atualizar, remover, listarPorUsuario, listarProximos, limpar };
