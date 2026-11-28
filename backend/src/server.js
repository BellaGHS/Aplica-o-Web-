const path = require('path');
// O .env precisa ser carregado ANTES de qualquer outro require,
// senão módulos como o token.js leem process.env vazio.
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const app = require('./app');
const { verificarConexao, fecharConexao } = require('./shared/database/conexao');

const PORT = process.env.PORT || 3000;

async function iniciar() {
    try {
        await verificarConexao();
        console.log(`Conectado ao Neo4j (banco: ${process.env.DB_NAME || 'padrão'})`);
    } catch (err) {
        console.error('Não foi possível conectar ao Neo4j:', err.message);
        process.exit(1);
    }

    const servidor = app.listen(PORT, () => {
        console.log(`Servidor rodando em http://localhost:${PORT}`);
    });

    const encerrar = async () => {
        servidor.close();
        await fecharConexao();
        process.exit(0);
    };
    process.on('SIGINT', encerrar);
    process.on('SIGTERM', encerrar);
}

iniciar();
