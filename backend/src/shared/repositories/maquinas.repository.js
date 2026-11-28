// Escolhe onde as máquinas são guardadas: Neo4j (normal) ou memória (testes).
// Os services só usam este arquivo e não sabem qual versão está ativa.
const usarMemoria = require('./usar-memoria');

module.exports = usarMemoria ? require('./memoria/maquinas.memoria') : require('./neo4j/maquinas.neo4j');
