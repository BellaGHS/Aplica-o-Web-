const request = require('supertest');
const app = require('../../src/app');

const usuarios = require('../../src/shared/repositories/usuarios.repository');
const maquinas = require('../../src/shared/repositories/maquinas.repository');
const projetos = require('../../src/shared/repositories/projetos.repository');
const conexoes = require('../../src/shared/repositories/conexoes.repository');
const { gerarToken } = require('../../src/shared/auth/token');

// Victor tem máquina; Pedro e Bia têm projetos.
let victor, pedro, bia, maquina, maquinaParada, projetoPedro, projetoConcluido, projetoBia;
const token = {};

beforeEach(() => {
    [usuarios, maquinas, projetos, conexoes].forEach((r) => r.limpar());

    victor = usuarios.salvar({ nome: 'Victor', email: 'v@email.com', telefone: '11911111111', razaoSocial: 'IMT', fornece: 'maquina' });
    pedro = usuarios.salvar({ nome: 'Pedro', email: 'p@email.com', telefone: '11922222222', razaoSocial: 'AACD', fornece: 'projeto' });
    bia = usuarios.salvar({ nome: 'Bia', email: 'b@email.com', telefone: '11933333333', razaoSocial: 'AACD', fornece: 'projeto' });
    [victor, pedro, bia].forEach((u) => { token[u.nome] = gerarToken(u.id); });

    maquina = maquinas.salvar({ nomeImpressora: 'Ender 3', disponivel: true, localizacao: 'Santos - SP', usuarioId: victor.id });
    maquinaParada = maquinas.salvar({ nomeImpressora: 'Parada', disponivel: false, usuarioId: victor.id });
    projetoPedro = projetos.salvar({ tituloProjeto: 'Órtese de braço', usuarioId: pedro.id });
    projetoConcluido = projetos.salvar({ tituloProjeto: 'Antigo', status: 'concluido', usuarioId: pedro.id });
    projetoBia = projetos.salvar({ tituloProjeto: 'Prótese', usuarioId: bia.id });
});

const pedir = (quem, corpo) =>
    request(app).post('/api/conexoes').set('Authorization', `Bearer ${token[quem]}`).send(corpo);
const listar = (quem) =>
    request(app).get('/api/conexoes').set('Authorization', `Bearer ${token[quem]}`);
const mudar = (quem, id, corpo) =>
    request(app).put(`/api/conexoes/${id}`).set('Authorization', `Bearer ${token[quem]}`).send(corpo);

describe('POST /api/conexoes', () => {
    test('quem tem projeto solicita uma máquina', async () => {
        const res = await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoPedro.id, mensagem: 'Pode imprimir?' });

        expect(res.status).toBe(201);
        expect(res.body.conexao.status).toBe('pendente');
        expect(res.body.conexao.item).toMatchObject({ tipo: 'maquina', nome: 'Ender 3' });
        expect(res.body.conexao.outraPessoa).toEqual({ nome: 'Victor', instituicao: 'IMT' }); // sem contato ainda
    });

    test('quem tem máquina oferece impressão para um projeto', async () => {
        const res = await pedir('Victor', { maquinaId: maquina.id, projetoId: projetoBia.id });

        expect(res.status).toBe(201);
        expect(res.body.conexao.item).toMatchObject({ tipo: 'projeto', nome: 'Prótese' });
    });

    test('não dá para usar o projeto de outra pessoa (403)', async () => {
        const res = await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoBia.id });
        expect(res.status).toBe(403);
    });

    test('máquina indisponível não recebe solicitação (400)', async () => {
        const res = await pedir('Pedro', { maquinaId: maquinaParada.id, projetoId: projetoPedro.id });
        expect(res.status).toBe(400);
    });

    test('projeto concluído não pode ser usado (400)', async () => {
        const res = await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoConcluido.id });
        expect(res.status).toBe(400);
    });

    test('não repete solicitação para o mesmo par (409), nem invertendo quem pede', async () => {
        await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoPedro.id });
        expect((await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoPedro.id })).status).toBe(409);
        expect((await pedir('Victor', { maquinaId: maquina.id, projetoId: projetoPedro.id })).status).toBe(409);
    });

    test('máquina ou projeto inexistente (404) e campos faltando (400)', async () => {
        expect((await pedir('Pedro', { maquinaId: 999, projetoId: projetoPedro.id })).status).toBe(404);
        expect((await pedir('Pedro', { projetoId: projetoPedro.id })).status).toBe(400);
    });

    test('mensagem longa demais (400)', async () => {
        const res = await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoPedro.id, mensagem: 'x'.repeat(501) });
        expect(res.status).toBe(400);
    });

    test('exige login (401)', async () => {
        const res = await request(app).post('/api/conexoes').send({});
        expect(res.status).toBe(401);
    });
});

describe('GET /api/conexoes e respostas', () => {
    let conexaoId;
    beforeEach(async () => {
        conexaoId = (await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoPedro.id })).body.conexao.id;
    });

    test('quem recebeu vê em "recebidas"; quem enviou vê em "enviadas"', async () => {
        const deVictor = (await listar('Victor')).body;
        expect(deVictor.recebidas).toHaveLength(1);
        expect(deVictor.recebidas[0].item).toMatchObject({ tipo: 'projeto', nome: 'Órtese de braço' });
        expect(deVictor.recebidas[0].outraPessoa.instituicao).toBe('AACD');
        expect(deVictor.totais).toEqual({ todos: 1, recebidas: 1, ativas: 0 });

        const dePedro = (await listar('Pedro')).body;
        expect(dePedro.enviadas).toHaveLength(1);
        expect(dePedro.recebidas).toHaveLength(0);
    });

    test('aceitar: vira ativa, em andamento, e mostra o contato para os dois', async () => {
        const res = await mudar('Victor', conexaoId, { acao: 'aceitar' });
        expect(res.status).toBe(200);
        expect(res.body.conexao.status).toBe('aceita');
        expect(res.body.conexao.andamento).toBe('em_andamento');

        const ativaPedro = (await listar('Pedro')).body.ativas[0];
        expect(ativaPedro.outraPessoa).toMatchObject({ email: 'v@email.com', telefone: '11911111111' });
        const ativaVictor = (await listar('Victor')).body.ativas[0];
        expect(ativaVictor.outraPessoa).toMatchObject({ email: 'p@email.com', telefone: '11922222222' });
    });

    test('quem enviou não pode aceitar a própria solicitação (403)', async () => {
        expect((await mudar('Pedro', conexaoId, { acao: 'aceitar' })).status).toBe(403);
    });

    test('recusar: some das listas', async () => {
        expect((await mudar('Victor', conexaoId, { acao: 'recusar' })).status).toBe(200);
        expect((await listar('Victor')).body.totais.todos).toBe(0);
        expect((await listar('Pedro')).body.totais.todos).toBe(0);
    });

    test('quem enviou cancela; quem recebeu não pode cancelar', async () => {
        expect((await mudar('Victor', conexaoId, { acao: 'cancelar' })).status).toBe(403);
        expect((await mudar('Pedro', conexaoId, { acao: 'cancelar' })).status).toBe(200);
        expect((await listar('Pedro')).body.enviadas).toHaveLength(0);
    });

    test('depois de recusada, dá para pedir de novo', async () => {
        await mudar('Victor', conexaoId, { acao: 'recusar' });
        expect((await pedir('Pedro', { maquinaId: maquina.id, projetoId: projetoPedro.id })).status).toBe(201);
    });

    test('não responde duas vezes (400)', async () => {
        await mudar('Victor', conexaoId, { acao: 'aceitar' });
        expect((await mudar('Victor', conexaoId, { acao: 'recusar' })).status).toBe(400);
    });

    test('andamento: só em conexão ativa, e só valores válidos', async () => {
        expect((await mudar('Victor', conexaoId, { andamento: 'concluido' })).status).toBe(400); // ainda pendente
        await mudar('Victor', conexaoId, { acao: 'aceitar' });

        const res = await mudar('Pedro', conexaoId, { andamento: 'paralisado' });
        expect(res.status).toBe(200);
        expect(res.body.conexao.andamento).toBe('paralisado');
        expect((await mudar('Pedro', conexaoId, { andamento: 'qualquer' })).status).toBe(400);
    });

    test('quem não participa não vê nem altera (404)', async () => {
        expect((await mudar('Bia', conexaoId, { acao: 'aceitar' })).status).toBe(404);
        expect((await listar('Bia')).body.totais.todos).toBe(0);
    });

    test('ação inválida (400)', async () => {
        expect((await mudar('Victor', conexaoId, { acao: 'talvez' })).status).toBe(400);
        expect((await mudar('Victor', conexaoId, {})).status).toBe(400);
    });

    test('se a máquina for removida, a conexão some da lista', async () => {
        maquinas.remover(maquina.id);
        expect((await listar('Pedro')).body.totais.todos).toBe(0);
    });
});
