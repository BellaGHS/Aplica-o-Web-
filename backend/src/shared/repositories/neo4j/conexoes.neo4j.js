// Conexões no Neo4j:
// (solicitante:Usuario)-[:SOLICITOU]->(c:Conexao {id, status, andamento, mensagem, criadoEm, atualizadoEm})-[:PARA]->(destinatario:Usuario)
// (c)-[:MAQUINA]->(:Maquina)   (c)-[:PROJETO]->(:Projeto)
// status: pendente | aceita | recusada | cancelada   andamento (só aceita): em_andamento | concluido | paralisado
const { executar } = require('../../database/conexao');

const RETORNO = `
    MATCH (s:Usuario)-[:SOLICITOU]->(c)-[:PARA]->(d:Usuario)
    MATCH (c)-[:MAQUINA]->(m:Maquina)
    MATCH (c)-[:PROJETO]->(p:Projeto)
    RETURN c, s.id AS solicitanteId, d.id AS destinatarioId, m.id AS maquinaId, p.id AS projetoId`;

function paraConexao(linha) {
    if (!linha) return null;
    const { c, ...ids } = linha;
    return {
        id: c.id,
        ...ids,
        mensagem: c.mensagem || '',
        status: c.status,
        andamento: c.andamento || null,
        criadoEm: c.criadoEm || null,
        atualizadoEm: c.atualizadoEm || null,
    };
}

async function criar({ solicitanteId, destinatarioId, maquinaId, projetoId, mensagem }) {
    const [linha] = await executar(
        `MATCH (s:Usuario {id: $solicitanteId}), (d:Usuario {id: $destinatarioId}),
               (m:Maquina {id: $maquinaId}), (p:Projeto {id: $projetoId})
         CREATE (s)-[:SOLICITOU]->(c:Conexao {
             id: randomUUID(), status: 'pendente', mensagem: $mensagem,
             criadoEm: datetime(), atualizadoEm: datetime()
         })-[:PARA]->(d)
         CREATE (c)-[:MAQUINA]->(m)
         CREATE (c)-[:PROJETO]->(p)
         WITH c ${RETORNO}`,
        { solicitanteId, destinatarioId, maquinaId, projetoId, mensagem }
    );
    return paraConexao(linha);
}

async function buscarPorId(id) {
    const [linha] = await executar(`MATCH (c:Conexao {id: $id}) WITH c ${RETORNO}`, { id: String(id) }, { leitura: true });
    return paraConexao(linha);
}

async function existeAbertaEntre(maquinaId, projetoId) {
    const [linha] = await executar(
        `MATCH (:Maquina {id: $maquinaId})<-[:MAQUINA]-(c:Conexao)-[:PROJETO]->(:Projeto {id: $projetoId})
         WHERE c.status IN ['pendente', 'aceita']
         RETURN count(c) > 0 AS existe`,
        { maquinaId, projetoId },
        { leitura: true }
    );
    return Boolean(linha?.existe);
}

async function listarDoUsuario(usuarioId) {
    const linhas = await executar(
        `MATCH (:Usuario {id: $usuarioId})-[:SOLICITOU|PARA]-(c:Conexao)
         WHERE c.status IN ['pendente', 'aceita']
         WITH DISTINCT c ORDER BY c.criadoEm DESC
         ${RETORNO}`,
        { usuarioId },
        { leitura: true }
    );
    return linhas.map(paraConexao);
}

async function atualizar(id, campos) {
    const [linha] = await executar(
        `MATCH (c:Conexao {id: $id}) SET c += $campos, c.atualizadoEm = datetime() WITH c ${RETORNO}`,
        { id: String(id), campos }
    );
    return paraConexao(linha);
}

module.exports = { criar, buscarPorId, existeAbertaEntre, listarDoUsuario, atualizar };
