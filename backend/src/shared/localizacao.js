// Regras de localização usadas por perfil, projetos e máquinas.
// O front pode mandar "Cidade - UF" num texto só, ou cidade e estado separados.
const cidades = require('./repositories/cidades.repository');
const { erro } = require('./erros');

const UFS = new Set(['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
    'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']);

// Permite digitar o estado por extenso ("São Paulo" -> "SP").
const NOMES_UF = {
    'acre': 'AC', 'alagoas': 'AL', 'amapa': 'AP', 'amazonas': 'AM', 'bahia': 'BA', 'ceara': 'CE',
    'distrito federal': 'DF', 'espirito santo': 'ES', 'goias': 'GO', 'maranhao': 'MA', 'mato grosso': 'MT',
    'mato grosso do sul': 'MS', 'minas gerais': 'MG', 'para': 'PA', 'paraiba': 'PB', 'parana': 'PR',
    'pernambuco': 'PE', 'piaui': 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN',
    'rio grande do sul': 'RS', 'rondonia': 'RO', 'roraima': 'RR', 'santa catarina': 'SC',
    'sao paulo': 'SP', 'sergipe': 'SE', 'tocantins': 'TO',
};
const normalizar = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const paraUf = (estado) => {
    const valor = String(estado || '').trim();
    return NOMES_UF[normalizar(valor)] || valor.toUpperCase();
};

// "Santos - SP", "Santos/SP" ou "Santos, SP" -> { cidade: 'Santos', estado: 'SP' }
function separarLocalizacao(texto) {
    const valor = String(texto || '').trim();
    const partes = valor.match(/^(.+?)\s*[-/,]\s*([^-/,]+)$/);
    if (partes && UFS.has(paraUf(partes[2]))) {
        return { cidade: partes[1].trim(), estado: paraUf(partes[2]) };
    }
    return { cidade: valor, estado: '' };
}

const formatarLocalizacao = (cidade, estado) =>
    [cidade, estado].filter(Boolean).join(' - ');

/**
 * Confere a cidade no banco do IBGE e devolve o objeto "local" que os repositories gravam:
 * { texto, cidade, estado, ponto }. O ponto é usado no cálculo de distância.
 * - exigirUf: true -> cidade e UF obrigatórias (cadastro de projeto/máquina)
 * - Sem UF (ex.: "Guarulhos") o texto é aceito, mas fica sem ponto (sem distância).
 */
async function resolverLocal({ texto, cidade, estado }, { exigirUf = false } = {}) {
    if (cidade === undefined && estado === undefined) ({ cidade, estado } = separarLocalizacao(texto));
    cidade = String(cidade || '').trim();
    estado = paraUf(estado);

    if (!cidade && !estado) {
        if (exigirUf) throw erro(400, 'Cidade e estado são obrigatórios');
        return { texto: '', cidade: '', estado: '', ponto: null };
    }
    if (!cidade || (exigirUf && !estado)) throw erro(400, 'Cidade e estado são obrigatórios');
    if (cidade.length > 120) throw erro(400, 'Localização inválida (máximo de 120 caracteres)');
    if (estado && !UFS.has(estado)) throw erro(400, 'Estado (UF) inválido');

    if (!estado) return { texto: cidade, cidade, estado: '', ponto: null };

    const encontrada = await cidades.buscar(cidade, estado);
    if (!encontrada) throw erro(400, `Cidade "${cidade}" não encontrada em ${estado}`);

    return {
        texto: formatarLocalizacao(encontrada.nome, estado),
        cidade: encontrada.nome,
        estado,
        ponto: encontrada.ponto,
    };
}

module.exports = { separarLocalizacao, formatarLocalizacao, resolverLocal };
