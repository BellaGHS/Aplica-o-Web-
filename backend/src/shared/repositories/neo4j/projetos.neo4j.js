// Projetos no Neo4j: (:Usuario)-[:CRIOU]->(:Projeto {...})
// Tradução entre o formato da API (tituloProjeto, dimensoes "C x L x A", materiais em texto...)
// e o formato do banco (nomeProjeto, comprimento/largura/altura, lista de materiais, prazo DATE...).
const { executar, criarPonto, neo4j } = require('../../database/conexao');
const { formatarLocalizacao } = require('../../localizacao');

const paraLista = (texto) =>
    String(texto || '').split(',').map((s) => s.trim()).filter(Boolean);

function paraData(texto) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(texto || ''));
    return m ? new neo4j.types.Date(neo4j.int(m[1]), neo4j.int(m[2]), neo4j.int(m[3])) : null;
}

// "20 x 30 x 10", "20x30x10 cm", "20,5 x 30 x 10" -> [20, 30, 10]
function paraDimensoes(texto) {
    const n = '(\\d+(?:[.,]\\d+)?)';
    const m = new RegExp(`${n}\\s*x\\s*${n}\\s*x\\s*${n}`, 'i').exec(String(texto || ''));
    return m ? m.slice(1, 4).map((v) => Number(v.replace(',', '.'))) : null;
}

function paraPropriedades(c) {
    const props = {};
    const se = (campo, fn) => { if (c[campo] !== undefined) fn(c[campo]); };

    se('tituloProjeto', (v) => { props.nomeProjeto = v; });
    se('quantidadePecas', (v) => { props.quantidadePecas = neo4j.int(v); });
    se('tipoPeca', (v) => { props.tipoPeca = String(v).toUpperCase(); });
    se('materiais', (v) => { props.materiais = paraLista(v); });
    se('descricao', (v) => { props.descricao = v; });
    se('prazo', (v) => { props.prazo = paraData(v); });
    se('semPrazo', (v) => { props.semPrazo = Boolean(v); });
    se('disponibilidade', (v) => { props.disponibilidade = v || null; });
    se('urgencia', (v) => { props.urgencia = v ? String(v).toUpperCase() : null; });
    se('status', (v) => { props.status = v; });
    se('imagemProjeto', (v) => { props.imagemUrl = v || null; });
    se('arquivo', (v) => { props.arquivoUrl = v || null; });
    se('dimensoes', (v) => {
        const d = paraDimensoes(v);
        [props.comprimento, props.largura, props.altura] = d || [null, null, null];
        props.dimensoesTexto = d ? null : (v || null);
    });
    se('local', (v) => {
        props.cidade = v.cidade || null;
        props.estado = v.estado || null;
        props.localizacao = v.ponto ? criarPonto(v.ponto) : null;
    });
    return props;
}

function paraProjeto(linha) {
    if (!linha) return null;
    const { p, donoId, dono, distancia } = linha;
    const temDimensoes = p.comprimento != null && p.largura != null && p.altura != null;
    const projeto = {
        id: p.id,
        tituloProjeto: p.nomeProjeto || '',
        quantidadePecas: p.quantidadePecas ?? '',
        tipoPeca: (p.tipoPeca || '').toLowerCase(),
        materiais: (p.materiais || []).join(', '),
        descricao: p.descricao || '',
        localizacao: formatarLocalizacao(p.cidade, p.estado),
        cidade: p.cidade || '',
        estado: p.estado || '',
        dimensoes: temDimensoes ? `${p.comprimento} x ${p.largura} x ${p.altura}` : (p.dimensoesTexto || ''),
        prazo: p.prazo || '',
        semPrazo: Boolean(p.semPrazo),
        disponibilidade: p.disponibilidade || '',
        urgencia: (p.urgencia || '').toLowerCase(),
        status: p.status || 'em_andamento',
        imagemProjeto: p.imagemUrl || '',
        arquivo: p.arquivoUrl || '',
        criadoEm: p.criadoEm || null,
        usuarioId: donoId || null,
        fornece: 'projeto',
    };
    if (distancia !== undefined) {
        projeto.distanciaKm = distancia == null ? null : Math.round(distancia / 100) / 10;
        projeto.dono = dono ? { id: donoId, nome: dono.nomeExibicao || dono.nomeCompleto } : null;
    }
    return projeto;
}

const RETORNO = 'OPTIONAL MATCH (dono:Usuario)-[:CRIOU]->(p) RETURN p, dono.id AS donoId LIMIT 1';

async function salvar(dados) {
    const { usuarioId, ...campos } = dados;
    const [linha] = await executar(
        `MATCH (u:Usuario {id: $usuarioId})
         CREATE (u)-[:CRIOU]->(p:Projeto {id: randomUUID(), criadoEm: datetime(), status: 'em_andamento'})
         SET p += $props
         RETURN p, u.id AS donoId`,
        { usuarioId, props: paraPropriedades(campos) }
    );
    return paraProjeto(linha);
}

async function buscarPorId(id) {
    const [linha] = await executar(`MATCH (p:Projeto {id: $id}) ${RETORNO}`, { id: String(id) }, { leitura: true });
    return paraProjeto(linha);
}

async function atualizar(id, campos) {
    const [linha] = await executar(
        `MATCH (p:Projeto {id: $id}) SET p += $props WITH p ${RETORNO}`,
        { id: String(id), props: paraPropriedades(campos) }
    );
    return paraProjeto(linha);
}

async function remover(id) {
    const linhas = await executar(`MATCH (p:Projeto {id: $id})
         // as conexões ligadas a este item deixam de fazer sentido: apaga junto
         OPTIONAL MATCH (c:Conexao)-[:PROJETO]->(p)
         WITH p, collect(c) AS conexoes
         FOREACH (x IN conexoes | DETACH DELETE x)
         DETACH DELETE p
         RETURN true AS ok`, { id: String(id) });
    return linhas.length > 0;
}

async function listarPorUsuario(usuarioId) {
    const linhas = await executar(
        `MATCH (u:Usuario {id: $usuarioId})-[:CRIOU]->(p:Projeto)
         RETURN p, u.id AS donoId ORDER BY p.criadoEm DESC`,
        { usuarioId },
        { leitura: true }
    );
    return linhas.map(paraProjeto);
}

// Projetos em andamento de outros usuários, do mais perto para o mais longe
// (distância entre a cidade do perfil e a cidade do projeto; sem cidade vai para o fim).
async function listarProximos({ usuarioId, busca = null, raioKm = null, limite = 50 }) {
    const linhas = await executar(
        `MATCH (eu:Usuario {id: $usuarioId})
         MATCH (dono:Usuario)-[:CRIOU]->(p:Projeto)
         WHERE dono.id <> $usuarioId
           AND coalesce(p.status, 'em_andamento') = 'em_andamento'
           AND ($busca IS NULL OR toLower(coalesce(p.nomeProjeto, '') + ' ' + coalesce(p.descricao, '')) CONTAINS $busca)
         WITH dono, p, point.distance(eu.localizacao, p.localizacao) AS distancia
         WHERE $raioMetros IS NULL OR distancia <= $raioMetros
         RETURN p, dono.id AS donoId, dono { .nomeCompleto, .nomeExibicao } AS dono, distancia
         ORDER BY distancia ASC, p.criadoEm DESC
         LIMIT $limite`,
        { usuarioId, busca, raioMetros: raioKm == null ? null : raioKm * 1000, limite: neo4j.int(limite) },
        { leitura: true }
    );
    return linhas.map(paraProjeto);
}

module.exports = { salvar, buscarPorId, atualizar, remover, listarPorUsuario, listarProximos };
