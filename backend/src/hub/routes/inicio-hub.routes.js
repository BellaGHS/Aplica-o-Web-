const express = require('express');
const controller = require('../controllers/inicio-hub.controller');
const autenticar = require('../../shared/middlewares/autenticar');

const router = express.Router();

// GET /api/hub/inicio?q=texto&raioKm=50
router.get('/hub/inicio', autenticar, controller.listar);
// GET /api/cidades?uf=SP
router.get('/cidades', controller.listarCidades);

module.exports = router;
