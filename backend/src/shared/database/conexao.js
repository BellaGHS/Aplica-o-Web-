// Conexão única com o Neo4j, compartilhada por todos os repositories.
// O driver é criado na primeira consulta (lazy), então nada conecta durante os testes.
const neo4j = require('neo4j-driver');

let driver = null;

function obterDriver() {
    if (!driver) {
        const { DB_URI, DB_USER, DB_PASSWORD } = process.env;
        if (!DB_URI || !DB_USER || !DB_PASSWORD) {
            throw new Error('Configure DB_URI, DB_USER e DB_PASSWORD no arquivo backend/src/.env');
        }
        driver = neo4j.driver(DB_URI, neo4j.auth.basic(DB_USER, DB_PASSWORD), {
            disableLosslessIntegers: true, // inteiros do banco chegam como Number normal do JS
        });
    }
    return driver;
}

// Converte os tipos especiais do Neo4j (datas, pontos, nós) para objetos JS simples.
function paraJs(valor) {
    if (valor === null || valor === undefined) return valor;
    if (Array.isArray(valor)) return valor.map(paraJs);
    if (neo4j.isDate(valor)) return valor.toString(); // 'AAAA-MM-DD'
    if (neo4j.isDateTime(valor) || neo4j.isLocalDateTime(valor)) return new Date(valor.toString()).toISOString();
    if (neo4j.isPoint(valor)) return { longitude: valor.x, latitude: valor.y };
    if (valor instanceof neo4j.types.Node) return paraJs(valor.properties);
    if (typeof valor === 'object') {
        const obj = {};
        for (const [chave, v] of Object.entries(valor)) obj[chave] = paraJs(v);
        return obj;
    }
    return valor;
}

// Traduz violações de constraint (email/cpf duplicado...) para erro 409.
function traduzirErro(err) {
    if (err.code === 'Neo.ClientError.Schema.ConstraintValidationFailed') {
        const campo = (err.message.match(/property `?(\w+)`?/) || [])[1];
        const nomes = { email: 'E-mail', cpf: 'CPF', cnpj: 'CNPJ' };
        const e = new Error(`${nomes[campo] || 'Registro'} já cadastrado`);
        e.status = 409;
        return e;
    }
    return err;
}

/**
 * Executa uma consulta Cypher e devolve as linhas como objetos JS.
 * @param {string} cypher
 * @param {object} params
 * @param {{ leitura?: boolean }} opcoes  leitura=true para consultas que não alteram o banco
 */
async function executar(cypher, params = {}, { leitura = false } = {}) {
    try {
        const { records } = await obterDriver().executeQuery(cypher, params, {
            database: process.env.DB_NAME || undefined,
            routing: leitura ? neo4j.routing.READ : neo4j.routing.WRITE,
        });
        return records.map((r) => paraJs(r.toObject()));
    } catch (err) {
        throw traduzirErro(err);
    }
}

async function verificarConexao() {
    await obterDriver().getServerInfo({ database: process.env.DB_NAME || undefined });
}

async function fecharConexao() {
    if (driver) {
        await driver.close();
        driver = null;
    }
}

// Cria um ponto geográfico (WGS-84) para gravar no banco.
const criarPonto = ({ longitude, latitude }) => new neo4j.types.Point(4326, longitude, latitude);

module.exports = { executar, verificarConexao, fecharConexao, criarPonto, neo4j };
