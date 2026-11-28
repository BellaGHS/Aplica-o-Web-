const service = require('../services/perfil.service');
const { responderErro } = require('../../shared/erros');

async function obter(req, res) {
    try {
        res.status(200).json({ perfil: await service.obter(req.usuarioId) });
    } catch (err) {
        responderErro(err, res);
    }
}

async function atualizar(req, res) {
    try {
        const perfil = await service.atualizar(req.usuarioId, req.body || {}, req.file);
        res.status(200).json({ mensagem: 'Perfil atualizado com sucesso', perfil });
    } catch (err) {
        responderErro(err, res);
    }
}

module.exports = { obter, atualizar };
