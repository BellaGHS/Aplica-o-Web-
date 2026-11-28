// Cidades e estados do IBGE que estão no banco: (:Cidade {nome, localizacao})-[:EM]->(:Estado {uf}).
// As 5.571 cidades são carregadas uma vez e ficam em cache, para buscar sem diferenciar
// maiúsculas/acentos ("sao paulo" encontra "São Paulo").
const usarMemoria = require('./usar-memoria');
const { executar } = require('../database/conexao');

const normalizar = (texto) =>
    String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

let cache = null; // Map 'nome|UF' -> { nome, uf, ponto }

async function carregar() {
    if (!cache) {
        const linhas = await executar(
            'MATCH (c:Cidade)-[:EM]->(e:Estado) RETURN c.nome AS nome, e.uf AS uf, c.localizacao AS ponto',
            {},
            { leitura: true }
        );
        cache = new Map(linhas.map((c) => [`${normalizar(c.nome)}|${c.uf}`, c]));
    }
    return cache;
}

// Devolve { nome, uf, ponto: {latitude, longitude} } ou null se a cidade não existe na UF.
async function buscar(cidade, uf) {
    if (usarMemoria) return { nome: cidade.trim(), uf, ponto: null };
    const mapa = await carregar();
    return mapa.get(`${normalizar(cidade)}|${String(uf).toUpperCase()}`) || null;
}

async function listarPorUf(uf) {
    if (usarMemoria) return [];
    const mapa = await carregar();
    return [...mapa.values()]
        .filter((c) => c.uf === String(uf).toUpperCase())
        .map((c) => c.nome)
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

module.exports = { buscar, listarPorUf, normalizar };
