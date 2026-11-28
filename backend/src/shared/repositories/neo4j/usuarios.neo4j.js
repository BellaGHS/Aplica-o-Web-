// Usuários no Neo4j:
// (:Usuario {id, nomeCompleto, cpf, telefone, email, senhaHash, ehFornecedor, ...})-[:PERTENCE_A]->(:Instituicao {cnpj, razaoSocial})
// O resto do backend usa os nomes antigos (nome, fornece, cnpj, razaoSocial...) e este arquivo faz a tradução.
const { executar, criarPonto } = require('../../database/conexao');
const { formatarLocalizacao } = require('../../localizacao');

const RETORNO = `
    OPTIONAL MATCH (u)-[:PERTENCE_A]->(i:Instituicao)
    RETURN u, i.cnpj AS cnpj, i.razaoSocial AS razaoSocial
    LIMIT 1`;

function paraUsuario(linha) {
    if (!linha) return undefined;
    const { u, cnpj, razaoSocial } = linha;
    return {
        id: u.id,
        nome: u.nomeCompleto,
        cpf: u.cpf,
        telefone: u.telefone,
        email: u.email,
        senhaHash: u.senhaHash,
        cnpj: cnpj || '',
        razaoSocial: razaoSocial || '',
        fornece: u.ehFornecedor ? 'maquina' : 'projeto',
        localizacao: formatarLocalizacao(u.cidade, u.estado),
        sobre: u.sobre || '',
        nomeExibicao: u.nomeExibicao || '',
        fotoPerfil: u.fotoPerfil || '',
        temPonto: Boolean(u.localizacao),
    };
}

// Converte os campos do service para as propriedades do nó (só os que vieram).
const MAPA = {
    nome: 'nomeCompleto', email: 'email', telefone: 'telefone',
    sobre: 'sobre', nomeExibicao: 'nomeExibicao', fotoPerfil: 'fotoPerfil',
};
function paraPropriedades(campos) {
    const props = {};
    for (const [campo, prop] of Object.entries(MAPA)) {
        if (campos[campo] !== undefined) props[prop] = campos[campo];
    }
    if (campos.local !== undefined) {
        props.cidade = campos.local.cidade || null; // null remove a propriedade
        props.estado = campos.local.estado || null;
        props.localizacao = campos.local.ponto ? criarPonto(campos.local.ponto) : null;
    }
    return props;
}

async function salvar(dados) {
    // MERGE: se a instituição (CNPJ) já existe, o usuário é ligado a ela.
    const [linha] = await executar(
        `MERGE (i:Instituicao {cnpj: $cnpj})
           ON CREATE SET i.razaoSocial = $razaoSocial
         CREATE (u:Usuario {
             id: randomUUID(), nomeCompleto: $nome, cpf: $cpf, telefone: $telefone, email: $email,
             senhaHash: $senhaHash, ehFornecedor: $ehFornecedor, criadoEm: datetime()
         })
         CREATE (u)-[:PERTENCE_A]->(i)
         WITH u ${RETORNO}`,
        {
            cnpj: dados.cnpj, razaoSocial: dados.razaoSocial, nome: dados.nome, cpf: dados.cpf,
            telefone: dados.telefone, email: dados.email, senhaHash: dados.senhaHash,
            ehFornecedor: dados.fornece === 'maquina',
        }
    );
    return paraUsuario(linha);
}

async function buscarPor(propriedade, valor) {
    const [linha] = await executar(`MATCH (u:Usuario {${propriedade}: $valor}) ${RETORNO}`, { valor }, { leitura: true });
    return paraUsuario(linha);
}

const buscarPorId = (id) => buscarPor('id', id);
const buscarPorEmail = (email) => buscarPor('email', email);
const buscarPorCpf = (cpf) => buscarPor('cpf', cpf);

async function buscarPorCnpj(cnpj) {
    const [linha] = await executar(
        `MATCH (u:Usuario)-[:PERTENCE_A]->(:Instituicao {cnpj: $cnpj}) WITH u LIMIT 1 ${RETORNO}`,
        { cnpj },
        { leitura: true }
    );
    return paraUsuario(linha);
}

async function atualizar(id, campos) {
    const [linha] = await executar(
        `MATCH (u:Usuario {id: $id}) SET u += $props WITH u ${RETORNO}`,
        { id, props: paraPropriedades(campos) }
    );
    return paraUsuario(linha);
}

module.exports = { salvar, buscarPorEmail, buscarPorCpf, buscarPorCnpj, buscarPorId, atualizar };
