const service = require('../services/cadastrar-projeto.service');
const { responderErro } = require('../../shared/erros');

async function cadastrar(req, res) {
    try {
        const imagem = req.files?.imagem?.[0];
        const arquivo = req.files?.arquivo?.[0];
        const projeto = await service.cadastrar(req.usuarioId, req.body, imagem, arquivo);
        res.status(201).json({ mensagem: 'Projeto cadastrado com sucesso', projeto });
    } catch (err) {
        responderErro(err, res);
    }
}

module.exports = { cadastrar };
