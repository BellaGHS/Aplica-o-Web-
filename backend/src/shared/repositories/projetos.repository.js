// Escolhe onde os projetos são guardados: Neo4j (normal) ou memória (testes).
// Os services só usam este arquivo e não sabem qual versão está ativa.
const usarMemoria = require('./usar-memoria');

module.exports = usarMemoria ? require('./memoria/projetos.memoria') : require('./neo4j/projetos.neo4j');
