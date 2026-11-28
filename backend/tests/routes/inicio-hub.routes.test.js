const request = require('supertest');
const app = require('../../src/app');

const usuarios = require('../../src/shared/repositories/usuarios.repository');
const projetos = require('../../src/shared/repositories/projetos.repository');
const maquinas = require('../../src/shared/repositories/maquinas.repository');
const { gerarToken } = require('../../src/shared/auth/token');

// Em memória não existe cálculo de distância (distanciaKm = null);
// a ordenação por distância é feita pelo Neo4j e testada manualmente.
let tokenMaquina, tokenProjeto, idMaquina, idProjeto;

beforeEach(() => {
    usuarios.limpar();
    projetos.limpar();
    maquinas.limpar();

    const fornecedorMaquina = usuarios.salvar({ nome: 'Victor', email: 'v@email.com', fornece: 'maquina' });
    const fornecedorProjeto = usuarios.salvar({ nome: 'Pedro', email: 'p@email.com', fornece: 'projeto' });
    tokenMaquina = gerarToken(fornecedorMaquina.id);
    tokenProjeto = gerarToken(fornecedorProjeto.id);

    idProjeto = projetos.salvar({ tituloProjeto: 'Órtese de braço', descricao: 'punho', usuarioId: fornecedorProjeto.id }).id;
    idMaquina = maquinas.salvar({ nomeImpressora: 'Ender 3', disponivel: true, usuarioId: fornecedorMaquina.id }).id;
    maquinas.salvar({ nomeImpressora: 'Parada', disponivel: false, usuarioId: fornecedorMaquina.id });
});

const inicio = (token, query = '') =>
    request(app).get(`/api/hub/inicio${query}`).set('Authorization', `Bearer ${token}`);

describe('GET /api/hub/inicio', () => {
    test('quem fornece máquina vê projetos', async () => {
        const res = await inicio(tokenMaquina);

        expect(res.status).toBe(200);
        expect(res.body.tipoLista).toBe('projetos');
        expect(res.body.itens.map((i) => i.id)).toEqual([idProjeto]);
        expect(res.body.itens[0].dono.nome).toBe('Pedro');
        expect(res.body.itens[0]).toHaveProperty('distanciaKm');
    });

    test('quem fornece projeto vê só máquinas disponíveis', async () => {
        const res = await inicio(tokenProjeto);

        expect(res.status).toBe(200);
        expect(res.body.tipoLista).toBe('maquinas');
        expect(res.body.itens.map((i) => i.id)).toEqual([idMaquina]);
    });

    test('filtra pelo texto de busca', async () => {
        const res = await inicio(tokenMaquina, '?q=inexistente');
        expect(res.body.itens).toHaveLength(0);
    });

    test('avisa quando o perfil não tem cidade para calcular distância', async () => {
        const res = await inicio(tokenMaquina);
        expect(res.body.origem.temPonto).toBe(false);
    });

    test('retorna 400 com raio inválido', async () => {
        const res = await inicio(tokenMaquina, '?raioKm=-3');
        expect(res.status).toBe(400);
    });

    test('exige login (401)', async () => {
        const res = await request(app).get('/api/hub/inicio');
        expect(res.status).toBe(401);
    });
});
