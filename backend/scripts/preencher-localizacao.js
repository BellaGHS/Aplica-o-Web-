// Copia o ponto geográfico da Cidade para máquinas e projetos que ainda não têm "localizacao".
// Necessário para registros criados antes do backend gravar a localização (ex.: dados de exemplo do dump).
// Só altera nós sem localizacao; pode rodar quantas vezes quiser.
//   Uso: node backend/scripts/preencher-localizacao.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../src/.env'), quiet: true });

const { executar, fecharConexao } = require('../src/shared/database/conexao');
const cidades = require('../src/shared/repositories/cidades.repository');

async function preencher(rotulo) {
    const semLocal = await executar(
        `MATCH (n:${rotulo}) WHERE n.localizacao IS NULL AND n.cidade IS NOT NULL AND n.estado IS NOT NULL
         RETURN n.id AS id, n.cidade AS cidade, n.estado AS estado`,
        {},
        { leitura: true }
    );

    let atualizados = 0;
    for (const { id, cidade, estado } of semLocal) {
        const encontrada = await cidades.buscar(cidade, estado);
        if (!encontrada) {
            console.log(`  ${rotulo} ${id}: cidade "${cidade} - ${estado}" não encontrada, ignorado`);
            continue;
        }
        await executar(
            `MATCH (n:${rotulo} {id: $id})
             SET n.localizacao = point({longitude: $lon, latitude: $lat}), n.cidade = $nome`,
            { id, lon: encontrada.ponto.longitude, lat: encontrada.ponto.latitude, nome: encontrada.nome }
        );
        atualizados++;
    }
    console.log(`${rotulo}: ${atualizados} de ${semLocal.length} preenchidos`);
}

(async () => {
    try {
        await preencher('Maquina');
        await preencher('Projeto');
        await preencher('Usuario');
    } catch (err) {
        console.error('Erro:', err.message);
        process.exitCode = 1;
    } finally {
        await fecharConexao();
    }
})();
