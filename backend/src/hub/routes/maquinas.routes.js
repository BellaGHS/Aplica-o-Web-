const express = require('express');
const controller = require('../controllers/maquinas.controller');
const autenticar = require('../../shared/middlewares/autenticar');
const upload = require('../middlewares/upload-maquina');

const router = express.Router();

// "/maquinas/minhas" precisa vir antes de "/maquinas/:maquinaId".
router.post('/maquinas', autenticar, upload.single('imagem'), controller.cadastrar);
router.get('/maquinas/minhas', autenticar, controller.listarMinhas);
router.get('/maquinas/:maquinaId', autenticar, controller.obter);
router.put('/maquinas/:maquinaId', autenticar, upload.single('imagem'), controller.atualizar);
router.delete('/maquinas/:maquinaId', autenticar, controller.remover);

module.exports = router;
