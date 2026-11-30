const service = require('../services/conexoes.service');
const { responderErro } = require('../../shared/erros');

async function solicitar(req, res) {
    try {
        const conexao = await service.solicitar(req.usuarioId, req.body || {});
        res.status(201).json({ mensagem: 'Solicitação enviada', conexao });
    } catch (err) {
        responderErro(err, res);
    }
}

async function listar(req, res) {
    try {
        res.status(200).json(await service.listar(req.usuarioId));
    } catch (err) {
        responderErro(err, res);
    }
}

async function atualizar(req, res) {
    try {
        const conexao = await service.atualizar(req.usuarioId, req.params.conexaoId, req.body || {});
        res.status(200).json({ mensagem: 'Conexão atualizada', conexao });
    } catch (err) {
        responderErro(err, res);
    }
}

module.exports = { solicitar, listar, atualizar };
