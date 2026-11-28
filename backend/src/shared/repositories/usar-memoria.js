// Nos testes (Jest define NODE_ENV=test) os repositories guardam tudo em memória,
// assim os testes rodam sem precisar do Neo4j ligado.
// Para forçar a memória fora dos testes: REPOSITORIO=memoria no .env.
module.exports = process.env.NODE_ENV === 'test' || process.env.REPOSITORIO === 'memoria';
