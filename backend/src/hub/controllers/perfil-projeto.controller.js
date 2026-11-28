const service = require('../services/perfil-projeto.service');
const { responderErro } = require('../../shared/erros');

async function obter(req, res) {
    try {
        res.status(200).json({ projeto: await service.obter(req.params.projetoId) });
    } catch (err) {
        responderErro(err, res);
    }
}

async function listarMeus(req, res) {
    try {
        res.status(200).json({ projetos: await service.listarMeus(req.usuarioId) });
    } catch (err) {
        responderErro(err, res);
    }
}

async function atualizar(req, res) {
    try {
        const imagem = req.files?.imagem?.[0];
        const arquivo = req.files?.arquivo?.[0];
        const projeto = await service.atualizar(req.usuarioId, req.params.projetoId, req.body || {}, imagem, arquivo);
        res.status(200).json({ mensagem: 'Projeto atualizado com sucesso', projeto });
    } catch (err) {
        responderErro(err, res);
    }
}

async function remover(req, res) {
    try {
        await service.remover(req.usuarioId, req.params.projetoId);
        res.status(200).json({ mensagem: 'Projeto apagado com sucesso' });
    } catch (err) {
        responderErro(err, res);
    }
}

module.exports = { obter, listarMeus, atualizar, remover };
