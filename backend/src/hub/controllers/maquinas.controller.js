const service = require('../services/maquinas.service');
const { responderErro } = require('../../shared/erros');

async function cadastrar(req, res) {
    try {
        const maquina = await service.cadastrar(req.usuarioId, req.body || {}, req.file);
        res.status(201).json({ mensagem: 'Máquina cadastrada com sucesso', maquina });
    } catch (err) {
        responderErro(err, res);
    }
}

async function listarMinhas(req, res) {
    try {
        // GET /api/maquinas/minhas?disponibilidade=disponivel|indisponivel|todos (opcional)
        const { maquinas, totais } = await service.listarMinhas(req.usuarioId, {
            disponibilidade: req.query.disponibilidade,
        });
        res.status(200).json({ maquinas, totais });
    } catch (err) {
        responderErro(err, res);
    }
}

async function obter(req, res) {
    try {
        res.status(200).json({ maquina: await service.obter(req.params.maquinaId) });
    } catch (err) {
        responderErro(err, res);
    }
}

async function atualizar(req, res) {
    try {
        const maquina = await service.atualizar(req.usuarioId, req.params.maquinaId, req.body || {}, req.file);
        res.status(200).json({ mensagem: 'Máquina atualizada com sucesso', maquina });
    } catch (err) {
        responderErro(err, res);
    }
}

async function remover(req, res) {
    try {
        await service.remover(req.usuarioId, req.params.maquinaId);
        res.status(200).json({ mensagem: 'Máquina removida com sucesso' });
    } catch (err) {
        responderErro(err, res);
    }
}

module.exports = { cadastrar, listarMinhas, obter, atualizar, remover };
