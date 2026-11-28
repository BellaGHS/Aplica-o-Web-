const request = require('supertest');
const app = require('../../src/app');

const usuarios = require('../../src/shared/repositories/usuarios.repository');
const maquinas = require('../../src/shared/repositories/maquinas.repository');
const { gerarToken } = require('../../src/shared/auth/token');

let tokenMaquina;   // usuário que fornece máquina
let tokenProjeto;   // usuário que fornece projeto
let idDono;

const dadosMaquinaValidos = () => ({
    nomeImpressora: 'Ender 3',
    marca: 'Creality',
    modelo: 'V2',
    materiais: 'PLA, PETG',
    cidade: 'Santos',
    estado: 'SP',
    disponibilidade: 'disponivel',
    descricao: 'Impressora para peças pequenas.',
});

function enviar(metodo, url, dados, token = tokenMaquina) {
    const req = request(app)[metodo](url).set('Authorization', `Bearer ${token}`);
    Object.entries(dados).forEach(([campo, valor]) => req.field(campo, String(valor)));
    return req;
}

beforeEach(() => {
    usuarios.limpar();
    maquinas.limpar();
    const dono = usuarios.salvar({ nome: 'Victor', email: 'victor@email.com', fornece: 'maquina' });
    const outro = usuarios.salvar({ nome: 'Pedro', email: 'pedro@email.com', fornece: 'projeto' });
    idDono = dono.id;
    tokenMaquina = gerarToken(dono.id);
    tokenProjeto = gerarToken(outro.id);
});

describe('POST /api/maquinas', () => {
    test('cadastra uma máquina com sucesso', async () => {
        const res = await enviar('post', '/api/maquinas', dadosMaquinaValidos());

        expect(res.status).toBe(201);
        expect(res.body.maquina.nomeImpressora).toBe('Ender 3');
        expect(res.body.maquina.materiais).toEqual(['PLA', 'PETG']);
        expect(res.body.maquina.disponivel).toBe(true);
        expect(res.body.maquina.localizacao).toBe('Santos - SP');
        expect(res.body.maquina.usuarioId).toBe(idDono);
    });

    test('quem fornece projeto não pode cadastrar máquina (403)', async () => {
        const res = await enviar('post', '/api/maquinas', dadosMaquinaValidos(), tokenProjeto);
        expect(res.status).toBe(403);
    });

    test('exige login (401)', async () => {
        const res = await request(app).post('/api/maquinas').send(dadosMaquinaValidos());
        expect(res.status).toBe(401);
    });

    test('retorna 400 sem nome da impressora', async () => {
        const res = await enviar('post', '/api/maquinas', { ...dadosMaquinaValidos(), nomeImpressora: '' });
        expect(res.status).toBe(400);
    });

    test('retorna 400 sem estado', async () => {
        const { estado, ...semEstado } = dadosMaquinaValidos();
        const res = await enviar('post', '/api/maquinas', semEstado);
        expect(res.status).toBe(400);
        expect(res.body.mensagem).toMatch(/estado/i);
    });

    test('retorna 400 sem disponibilidade', async () => {
        const { disponibilidade, ...sem } = dadosMaquinaValidos();
        const res = await enviar('post', '/api/maquinas', sem);
        expect(res.status).toBe(400);
    });
});

describe('GET /api/maquinas/minhas', () => {
    test('lista só as máquinas do usuário', async () => {
        await enviar('post', '/api/maquinas', dadosMaquinaValidos());
        await enviar('post', '/api/maquinas', { ...dadosMaquinaValidos(), nomeImpressora: 'Prusa' });

        const res = await request(app).get('/api/maquinas/minhas').set('Authorization', `Bearer ${tokenMaquina}`);
        expect(res.status).toBe(200);
        expect(res.body.maquinas).toHaveLength(2);

        const outro = await request(app).get('/api/maquinas/minhas').set('Authorization', `Bearer ${tokenProjeto}`);
        expect(outro.body.maquinas).toHaveLength(0);
    });
});

describe('PUT e DELETE /api/maquinas/:maquinaId', () => {
    let maquinaId;
    beforeEach(async () => {
        maquinaId = (await enviar('post', '/api/maquinas', dadosMaquinaValidos())).body.maquina.id;
    });

    test('o dono desativa a máquina', async () => {
        const res = await request(app)
            .put(`/api/maquinas/${maquinaId}`)
            .set('Authorization', `Bearer ${tokenMaquina}`)
            .send({ disponivel: false });

        expect(res.status).toBe(200);
        expect(res.body.maquina.disponivel).toBe(false);
        expect(res.body.maquina.nomeImpressora).toBe('Ender 3');
    });

    test('outro usuário não pode editar (403)', async () => {
        const res = await request(app)
            .put(`/api/maquinas/${maquinaId}`)
            .set('Authorization', `Bearer ${tokenProjeto}`)
            .send({ disponivel: false });
        expect(res.status).toBe(403);
    });

    test('retorna 404 para máquina inexistente', async () => {
        const res = await request(app).get('/api/maquinas/999').set('Authorization', `Bearer ${tokenMaquina}`);
        expect(res.status).toBe(404);
    });

    test('o dono remove a máquina', async () => {
        const res = await request(app).delete(`/api/maquinas/${maquinaId}`).set('Authorization', `Bearer ${tokenMaquina}`);
        expect(res.status).toBe(200);
        expect(maquinas.buscarPorId(maquinaId)).toBeUndefined();
    });
});
