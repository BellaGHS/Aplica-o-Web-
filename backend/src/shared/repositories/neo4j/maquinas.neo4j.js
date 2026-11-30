// Máquinas no Neo4j: (:Usuario)-[:CADASTROU]->(:Maquina {...})
const { executar, criarPonto, neo4j } = require('../../database/conexao');
const { formatarLocalizacao } = require('../../localizacao');

function paraPropriedades(c) {
    const props = {};
    const se = (campo, fn) => { if (c[campo] !== undefined) fn(c[campo]); };

    se('nomeImpressora', (v) => { props.nomeImpressora = v; });
    se('marca', (v) => { props.marca = v; });
    se('modelo', (v) => { props.modelo = v; });
    se('materiais', (v) => { props.materiaisDisponiveis = v; });
    se('descricao', (v) => { props.descricao = v; });
    se('disponivel', (v) => { props.disponivel = Boolean(v); });
    se('imagemUrl', (v) => { props.imagemUrl = v || null; });
    se('local', (v) => {
        props.cidade = v.cidade || null;
        props.estado = v.estado || null;
        props.localizacao = v.ponto ? criarPonto(v.ponto) : null;
    });
    return props;
}

function paraMaquina(linha) {
    if (!linha) return null;
    const { m, donoId, dono, distancia } = linha;
    const maquina = {
        id: m.id,
        nomeImpressora: m.nomeImpressora || '',
        marca: m.marca || '',
        modelo: m.modelo || '',
        materiais: m.materiaisDisponiveis || [],
        descricao: m.descricao || '',
        disponivel: Boolean(m.disponivel),
        imagemUrl: m.imagemUrl || '',
        localizacao: formatarLocalizacao(m.cidade, m.estado),
        cidade: m.cidade || '',
        estado: m.estado || '',
        criadoEm: m.criadoEm || null,
        usuarioId: donoId || null,
    };
    if (distancia !== undefined) {
        maquina.distanciaKm = distancia == null ? null : Math.round(distancia / 100) / 10;
        maquina.dono = dono ? { id: donoId, nome: dono.nomeExibicao || dono.nomeCompleto } : null;
    }
    return maquina;
}

const RETORNO = 'OPTIONAL MATCH (dono:Usuario)-[:CADASTROU]->(m) RETURN m, dono.id AS donoId LIMIT 1';

async function salvar(dados) {
    const { usuarioId, ...campos } = dados;
    const [linha] = await executar(
        `MATCH (u:Usuario {id: $usuarioId})
         CREATE (u)-[:CADASTROU]->(m:Maquina {id: randomUUID(), criadoEm: datetime()})
         SET m += $props
         RETURN m, u.id AS donoId`,
        { usuarioId, props: paraPropriedades(campos) }
    );
    return paraMaquina(linha);
}

async function buscarPorId(id) {
    const [linha] = await executar(`MATCH (m:Maquina {id: $id}) ${RETORNO}`, { id: String(id) }, { leitura: true });
    return paraMaquina(linha);
}

async function atualizar(id, campos) {
    const [linha] = await executar(
        `MATCH (m:Maquina {id: $id}) SET m += $props WITH m ${RETORNO}`,
        { id: String(id), props: paraPropriedades(campos) }
    );
    return paraMaquina(linha);
}

async function remover(id) {
    const linhas = await executar(`MATCH (m:Maquina {id: $id})
         // as conexões ligadas a este item deixam de fazer sentido: apaga junto
         OPTIONAL MATCH (c:Conexao)-[:MAQUINA]->(m)
         WITH m, collect(c) AS conexoes
         FOREACH (x IN conexoes | DETACH DELETE x)
         DETACH DELETE m
         RETURN true AS ok`, { id: String(id) });
    return linhas.length > 0;
}

async function listarPorUsuario(usuarioId) {
    const linhas = await executar(
        `MATCH (u:Usuario {id: $usuarioId})-[:CADASTROU]->(m:Maquina)
         RETURN m, u.id AS donoId ORDER BY m.criadoEm DESC`,
        { usuarioId },
        { leitura: true }
    );
    return linhas.map(paraMaquina);
}

// Máquinas disponíveis de outros usuários, da mais perto para a mais longe.
async function listarProximas({ usuarioId, busca = null, raioKm = null, limite = 50 }) {
    const linhas = await executar(
        `MATCH (eu:Usuario {id: $usuarioId})
         MATCH (dono:Usuario)-[:CADASTROU]->(m:Maquina)
         WHERE dono.id <> $usuarioId AND m.disponivel = true
           AND ($busca IS NULL OR toLower(coalesce(m.nomeImpressora, '') + ' ' + coalesce(m.marca, '') + ' '
                + coalesce(m.modelo, '') + ' ' + coalesce(m.descricao, '')) CONTAINS $busca)
         WITH dono, m, point.distance(eu.localizacao, m.localizacao) AS distancia
         WHERE $raioMetros IS NULL OR distancia <= $raioMetros
         RETURN m, dono.id AS donoId, dono { .nomeCompleto, .nomeExibicao } AS dono, distancia
         ORDER BY distancia ASC, m.criadoEm DESC
         LIMIT $limite`,
        { usuarioId, busca, raioMetros: raioKm == null ? null : raioKm * 1000, limite: neo4j.int(limite) },
        { leitura: true }
    );
    return linhas.map(paraMaquina);
}

module.exports = { salvar, buscarPorId, atualizar, remover, listarPorUsuario, listarProximas };
