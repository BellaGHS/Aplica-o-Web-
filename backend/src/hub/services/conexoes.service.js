// Conexões: liga uma MÁQUINA a um PROJETO.
// - Quem tem projeto "solicita" uma máquina; quem tem máquina "oferece impressão" para um projeto.
// - O dono do outro item aceita ou recusa. Quem enviou pode cancelar enquanto estiver pendente.
// - Depois de aceita, as duas pessoas veem o e-mail e o telefone uma da outra
//   e podem marcar o andamento: em andamento, concluído ou paralisado.
const conexoes = require('../../shared/repositories/conexoes.repository');
const usuarios = require('../../shared/repositories/usuarios.repository');
const maquinas = require('../../shared/repositories/maquinas.repository');
const projetos = require('../../shared/repositories/projetos.repository');
const { erro } = require('../../shared/erros');

const ANDAMENTOS = ['em_andamento', 'concluido', 'paralisado'];

const mesmoId = (a, b) => String(a) === String(b);

// ---------- solicitar ----------
async function solicitar(usuarioId, dados = {}) {
    const { maquinaId, projetoId } = dados;
    if (!maquinaId || !projetoId) throw erro(400, 'Informe a máquina e o projeto');

    const mensagem = dados.mensagem === undefined ? '' : dados.mensagem;
    if (typeof mensagem !== 'string' || mensagem.length > 500) {
        throw erro(400, 'Mensagem inválida (máximo de 500 caracteres)');
    }

    const usuario = await usuarios.buscarPorId(usuarioId);
    if (!usuario) throw erro(404, 'Usuário não encontrado');

    const [maquina, projeto] = await Promise.all([maquinas.buscarPorId(maquinaId), projetos.buscarPorId(projetoId)]);
    if (!maquina) throw erro(404, 'Máquina não encontrada');
    if (!projeto) throw erro(404, 'Projeto não encontrado');

    // quem envia precisa ser dono do item do seu tipo; o destinatário é o dono do outro item
    const souDonoDaMaquina = usuario.fornece === 'maquina' && mesmoId(maquina.usuarioId, usuarioId);
    const souDonoDoProjeto = usuario.fornece === 'projeto' && mesmoId(projeto.usuarioId, usuarioId);
    if (!souDonoDaMaquina && !souDonoDoProjeto) {
        throw erro(403, usuario.fornece === 'maquina'
            ? 'Escolha uma das suas máquinas para oferecer'
            : 'Escolha um dos seus projetos para solicitar a máquina');
    }

    const destinatarioId = souDonoDaMaquina ? projeto.usuarioId : maquina.usuarioId;
    if (destinatarioId == null) throw erro(400, 'Este item não tem dono');
    if (mesmoId(destinatarioId, usuarioId)) throw erro(400, 'Você não pode se conectar com você mesmo');

    if (!maquina.disponivel) throw erro(400, 'Esta máquina não está disponível');
    if ((projeto.status || 'em_andamento') !== 'em_andamento') throw erro(400, 'Este projeto não está em andamento');

    if (await conexoes.existeAbertaEntre(maquina.id, projeto.id)) {
        throw erro(409, 'Já existe uma solicitação ou conexão entre esta máquina e este projeto');
    }

    const conexao = await conexoes.criar({
        solicitanteId: usuarioId,
        destinatarioId,
        maquinaId: maquina.id,
        projetoId: projeto.id,
        mensagem: mensagem.trim(),
    });
    return montar(conexao, usuarioId);
}

// ---------- montar o que a tela mostra ----------
const resumoMaquina = (m) => ({
    tipo: 'maquina', id: m.id, nome: m.nomeImpressora || '', imagem: m.imagemUrl || '', localizacao: m.localizacao || '',
});
const resumoProjeto = (p) => ({
    tipo: 'projeto', id: p.id, nome: p.tituloProjeto || '', imagem: p.imagemProjeto || '', localizacao: p.localizacao || '',
});

// "cache" evita buscar a mesma máquina/projeto/usuário várias vezes na mesma listagem
async function montar(c, usuarioId, cache = new Map()) {
    const buscar = (repo, id) => {
        const chave = `${repo === usuarios ? 'u' : repo === maquinas ? 'm' : 'p'}:${id}`;
        if (!cache.has(chave)) cache.set(chave, repo.buscarPorId(id));
        return cache.get(chave);
    };

    const souSolicitante = mesmoId(c.solicitanteId, usuarioId);
    const outraId = souSolicitante ? c.destinatarioId : c.solicitanteId;
    const [maquina, projeto, outra] = await Promise.all([
        buscar(maquinas, c.maquinaId), buscar(projetos, c.projetoId), buscar(usuarios, outraId),
    ]);
    if (!maquina || !projeto || !outra) return null; // item apagado: a conexão some da lista

    // o card mostra o item da OUTRA pessoa
    const outraTemMaquina = mesmoId(maquina.usuarioId, outraId);
    const ativa = c.status === 'aceita';

    return {
        id: c.id,
        status: c.status,
        andamento: ativa ? (c.andamento || 'em_andamento') : null,
        mensagem: c.mensagem || '',
        criadoEm: c.criadoEm,
        souSolicitante,
        item: outraTemMaquina ? resumoMaquina(maquina) : resumoProjeto(projeto),
        meuItem: outraTemMaquina ? resumoProjeto(projeto) : resumoMaquina(maquina),
        outraPessoa: {
            nome: outra.nomeExibicao || outra.nome || '',
            instituicao: outra.razaoSocial || '',
            // contato só depois de aceita
            ...(ativa ? { email: outra.email || '', telefone: outra.telefone || '' } : {}),
        },
    };
}

// ---------- listar ----------
async function listar(usuarioId) {
    const cache = new Map();
    const todas = (await conexoes.listarDoUsuario(usuarioId))
        .sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
    const montadas = (await Promise.all(todas.map((c) => montar(c, usuarioId, cache)))).filter(Boolean);

    const recebidas = montadas.filter((c) => c.status === 'pendente' && !c.souSolicitante);
    const enviadas = montadas.filter((c) => c.status === 'pendente' && c.souSolicitante);
    const ativas = montadas.filter((c) => c.status === 'aceita');

    return {
        recebidas,
        enviadas,
        ativas,
        totais: { todos: montadas.length, recebidas: recebidas.length, ativas: ativas.length },
    };
}

// ---------- responder / atualizar ----------
async function atualizar(usuarioId, conexaoId, dados = {}) {
    const c = await conexoes.buscarPorId(conexaoId);
    const participa = c && (mesmoId(c.solicitanteId, usuarioId) || mesmoId(c.destinatarioId, usuarioId));
    if (!participa) throw erro(404, 'Conexão não encontrada');

    const souDestinatario = mesmoId(c.destinatarioId, usuarioId);
    let campos;

    if (dados.acao !== undefined) {
        if (c.status !== 'pendente') throw erro(400, 'Esta solicitação já foi respondida');

        if (dados.acao === 'aceitar' || dados.acao === 'recusar') {
            if (!souDestinatario) throw erro(403, 'Só quem recebeu a solicitação pode responder');
            campos = dados.acao === 'aceitar'
                ? { status: 'aceita', andamento: 'em_andamento' }
                : { status: 'recusada' };
        } else if (dados.acao === 'cancelar') {
            if (souDestinatario) throw erro(403, 'Só quem enviou a solicitação pode cancelar');
            campos = { status: 'cancelada' };
        } else {
            throw erro(400, 'Ação inválida (use aceitar, recusar ou cancelar)');
        }
    } else if (dados.andamento !== undefined) {
        if (c.status !== 'aceita') throw erro(400, 'Só conexões ativas têm andamento');
        if (!ANDAMENTOS.includes(dados.andamento)) throw erro(400, 'Andamento inválido');
        campos = { andamento: dados.andamento };
    } else {
        throw erro(400, 'Nada para atualizar');
    }

    const atualizada = await conexoes.atualizar(conexaoId, campos);
    return montar(atualizada, usuarioId);
}

module.exports = { solicitar, listar, atualizar };
