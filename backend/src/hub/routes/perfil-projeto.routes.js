const express = require('express');
const controller = require('../controllers/perfil-projeto.controller');
const autenticar = require('../../shared/middlewares/autenticar');
const upload = require('../middlewares/upload-projeto');

const router = express.Router();

const receberArquivos = upload.fields([
    { name: 'imagem', maxCount: 1 },
    { name: 'arquivo', maxCount: 1 }
]);

// "/projetos/meus" precisa vir antes de "/projetos/:projetoId", senão "meus" vira um id.
router.get('/projetos/meus', autenticar, controller.listarMeus);
router.get('/projetos/:projetoId', autenticar, controller.obter);
router.put('/projetos/:projetoId', autenticar, receberArquivos, controller.atualizar);
router.delete('/projetos/:projetoId', autenticar, controller.remover);

module.exports = router;
