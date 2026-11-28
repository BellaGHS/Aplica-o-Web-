// Escolhe onde os usuarios são guardados: Neo4j (normal) ou memória (testes).
// Os services só usam este arquivo e não sabem qual versão está ativa.
const usarMemoria = require('./usar-memoria');

module.exports = usarMemoria ? require('./memoria/usuarios.memoria') : require('./neo4j/usuarios.neo4j');
