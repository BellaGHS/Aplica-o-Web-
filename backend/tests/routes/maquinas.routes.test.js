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

describe('GET /api/maquinas/minhas — abas e totais', () => {
    const listar = (query = '', token = tokenMaquina) =>
        request(app).get(`/api/maquinas/minhas${query}`).set('Authorization', `Bearer ${token}`);

    beforeEach(async () => {
        await enviar('post', '/api/maquinas', dadosMaquinaValidos());
        await enviar('post', '/api/maquinas', { ...dadosMaquinaValidos(), nomeImpressora: 'Prusa' });
        await enviar('post', '/api/maquinas', {
            ...dadosMaquinaValidos(), nomeImpressora: 'Bambu', disponibilidade: 'indisponivel',
        });
    });

    test('devolve os totais das abas', async () => {
        const res = await listar();
        expect(res.status).toBe(200);
        expect(res.body.maquinas).toHaveLength(3);
        expect(res.body.totais).toEqual({ todos: 3, disponiveis: 2, indisponiveis: 1 });
    });

    test('a máquina mais nova vem primeiro', async () => {
        const res = await listar();
        expect(res.body.maquinas[0].nomeImpressora).toBe('Bambu');
    });

    test('filtra só as disponíveis, mas os totais continuam de todas', async () => {
        const res = await listar('?disponibilidade=disponivel');
        expect(res.status).toBe(200);
        expect(res.body.maquinas).toHaveLength(2);
        expect(res.body.maquinas.every((m) => m.disponivel)).toBe(true);
        expect(res.body.totais.todos).toBe(3);
    });

    test('filtra só as indisponíveis', async () => {
        const res = await listar('?disponibilidade=indisponivel');
        expect(res.body.maquinas.map((m) => m.nomeImpressora)).toEqual(['Bambu']);
    });

    test('"todos" devolve a lista inteira', async () => {
        const res = await listar('?disponibilidade=todos');
        expect(res.body.maquinas).toHaveLength(3);
    });

    test('filtro inválido retorna 400', async () => {
        const res = await listar('?disponibilidade=talvez');
        expect(res.status).toBe(400);
    });

    test('usuário sem máquinas recebe lista vazia e totais zerados', async () => {
        const res = await listar('', tokenProjeto);
        expect(res.body.maquinas).toEqual([]);
        expect(res.body.totais).toEqual({ todos: 0, disponiveis: 0, indisponiveis: 0 });
    });

    test('desativar pelo PUT atualiza os totais', async () => {
        const id = (await listar()).body.maquinas[1].id;
        await request(app)
            .put(`/api/maquinas/${id}`)
            .set('Authorization', `Bearer ${tokenMaquina}`)
            .send({ disponivel: false });

        const res = await listar();
        expect(res.body.totais).toEqual({ todos: 3, disponiveis: 1, indisponiveis: 2 });
    });

    test('reativar pelo PUT volta para disponível', async () => {
        const id = (await listar('?disponibilidade=indisponivel')).body.maquinas[0].id;
        const res = await request(app)
            .put(`/api/maquinas/${id}`)
            .set('Authorization', `Bearer ${tokenMaquina}`)
            .send({ disponivel: true });
        expect(res.status).toBe(200);
        expect(res.body.maquina.disponivel).toBe(true);
    });

    test('exige login (401)', async () => {
        const res = await request(app).get('/api/maquinas/minhas');
        expect(res.status).toBe(401);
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

describe('imagens da máquina no disco', () => {
    const fs = require('fs');
    const path = require('path');
    const pasta = path.join(__dirname, '../../../uploads/maquinas');
    const arquivos = () => (fs.existsSync(pasta) ? fs.readdirSync(pasta) : []);
    // PNG de 1x1 pixel
    const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'base64'
    );
    // o fs.unlink do apagarUpload não é esperado (await), então damos um instante para ele terminar
    const esperar = () => new Promise((r) => setTimeout(r, 50));

    test('cadastro com erro não deixa a imagem enviada no disco', async () => {
        const antes = arquivos();
        const res = await enviar('post', '/api/maquinas', { ...dadosMaquinaValidos(), nomeImpressora: '' })
            .attach('imagem', png, 'foto.png');
        await esperar();

        expect(res.status).toBe(400);
        expect(arquivos()).toEqual(antes);
    });

    test('remover a máquina apaga a imagem dela', async () => {
        const criada = await enviar('post', '/api/maquinas', dadosMaquinaValidos()).attach('imagem', png, 'foto.png');
        const nomeArquivo = path.basename(criada.body.maquina.imagemUrl);
        expect(arquivos()).toContain(nomeArquivo);

        await request(app)
            .delete(`/api/maquinas/${criada.body.maquina.id}`)
            .set('Authorization', `Bearer ${tokenMaquina}`);
        await esperar();

        expect(arquivos()).not.toContain(nomeArquivo);
    });

    test('trocar a imagem apaga a antiga', async () => {
        const criada = await enviar('post', '/api/maquinas', dadosMaquinaValidos()).attach('imagem', png, 'a.png');
        const antiga = path.basename(criada.body.maquina.imagemUrl);

        const editada = await request(app)
            .put(`/api/maquinas/${criada.body.maquina.id}`)
            .set('Authorization', `Bearer ${tokenMaquina}`)
            .attach('imagem', png, 'b.png');
        await esperar();

        const nova = path.basename(editada.body.maquina.imagemUrl);
        expect(arquivos()).not.toContain(antiga);
        expect(arquivos()).toContain(nova);

        // limpa o que o teste criou
        await request(app).delete(`/api/maquinas/${criada.body.maquina.id}`).set('Authorization', `Bearer ${tokenMaquina}`);
    });
});
