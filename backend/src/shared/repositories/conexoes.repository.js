// Escolhe onde as conexões são guardadas: Neo4j (normal) ou memória (testes).
// Os services só usam este arquivo e não sabem qual versão está ativa.
const usarMemoria = require('./usar-memoria');

module.exports = usarMemoria ? require('./memoria/conexoes.memoria') : require('./neo4j/conexoes.neo4j');
