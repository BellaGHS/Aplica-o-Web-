const express = require('express');
const controller = require('../controllers/conexoes.controller');
const autenticar = require('../../shared/middlewares/autenticar');

const router = express.Router();

// POST /api/conexoes          { maquinaId, projetoId, mensagem? }   -> envia solicitação
// GET  /api/conexoes                                                -> recebidas, enviadas, ativas, totais
// PUT  /api/conexoes/:id       { acao: aceitar|recusar|cancelar }  ou  { andamento: em_andamento|concluido|paralisado }
router.post('/conexoes', autenticar, controller.solicitar);
router.get('/conexoes', autenticar, controller.listar);
router.put('/conexoes/:conexaoId', autenticar, controller.atualizar);

module.exports = router;
