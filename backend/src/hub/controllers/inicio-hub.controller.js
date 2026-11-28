const service = require('../services/inicio-hub.service');
const cidades = require('../../shared/repositories/cidades.repository');
const { responderErro, erro } = require('../../shared/erros');

async function listar(req, res) {
    try {
        res.status(200).json(await service.listar(req.usuarioId, req.query));
    } catch (err) {
        responderErro(err, res);
    }
}

// Lista as cidades de uma UF (para sugestões nos formulários).
async function listarCidades(req, res) {
    try {
        const uf = String(req.query.uf || '');
        if (!/^[A-Za-z]{2}$/.test(uf)) throw erro(400, 'Informe a UF. Ex.: /api/cidades?uf=SP');
        res.status(200).json({ cidades: await cidades.listarPorUf(uf) });
    } catch (err) {
        responderErro(err, res);
    }
}

module.exports = { listar, listarCidades };
