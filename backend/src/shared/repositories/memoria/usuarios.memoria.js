// Versão em memória (usada nos testes). Mesmas funções da versão Neo4j.
const usuarios = [];
let proximoId = 1;

// "local" vem do service ({ texto, cidade, estado, ponto }); aqui guardamos só o texto.
function aplicarLocal(dados) {
    const { local, ...resto } = dados;
    if (local !== undefined) resto.localizacao = local.texto;
    return resto;
}

function salvar(dados) {
    const novo = { id: proximoId++, ...aplicarLocal(dados) };
    usuarios.push(novo);
    return novo;
}

const buscarPorEmail = (email) => usuarios.find((u) => u.email === email);
const buscarPorCpf = (cpf) => usuarios.find((u) => u.cpf === cpf);
const buscarPorCnpj = (cnpj) => usuarios.find((u) => u.cnpj === cnpj);
const buscarPorId = (id) => usuarios.find((u) => u.id === id);

function atualizar(id, campos) {
    const usuario = buscarPorId(id);
    if (!usuario) return undefined;
    Object.assign(usuario, aplicarLocal(campos));
    return usuario;
}

function limpar() {
    usuarios.length = 0;
    proximoId = 1;
}

module.exports = { salvar, buscarPorEmail, buscarPorCpf, buscarPorCnpj, buscarPorId, atualizar, limpar };
