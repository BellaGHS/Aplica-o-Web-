// Versão em memória (usada nos testes). Mesmas funções da versão Neo4j.
// Uma conexão guarda só os ids; o service monta o resto com os outros repositories.
const conexoes = [];
let proximoId = 1;

const ABERTAS = ['pendente', 'aceita'];

function criar({ solicitanteId, destinatarioId, maquinaId, projetoId, mensagem }) {
    const agora = new Date().toISOString();
    const nova = {
        id: proximoId++, solicitanteId, destinatarioId, maquinaId, projetoId,
        mensagem, status: 'pendente', andamento: null, criadoEm: agora, atualizadoEm: agora,
    };
    conexoes.push(nova);
    return { ...nova };
}

function buscarPorId(id) {
    const c = conexoes.find((x) => x.id === Number(id));
    return c ? { ...c } : null;
}

const existeAbertaEntre = (maquinaId, projetoId) =>
    conexoes.some((c) => c.maquinaId === maquinaId && c.projetoId === projetoId && ABERTAS.includes(c.status));

// pendentes e aceitas em que o usuário participa, da mais nova para a mais antiga
const listarDoUsuario = (usuarioId) =>
    conexoes
        .filter((c) => (c.solicitanteId === usuarioId || c.destinatarioId === usuarioId) && ABERTAS.includes(c.status))
        .reverse()
        .map((c) => ({ ...c }));

function atualizar(id, campos) {
    const c = conexoes.find((x) => x.id === Number(id));
    if (!c) return null;
    Object.assign(c, campos, { atualizadoEm: new Date().toISOString() });
    return { ...c };
}

function limpar() {
    conexoes.length = 0;
    proximoId = 1;
}

module.exports = { criar, buscarPorId, existeAbertaEntre, listarDoUsuario, atualizar, limpar };
