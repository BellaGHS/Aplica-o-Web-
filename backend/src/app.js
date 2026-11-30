const express = require('express');
const path = require('path');
const multer = require('multer');

const app = express();

app.use(express.json());

const pastaFront = path.join(__dirname, '../../frontend/src');
app.use('/frontend/src', express.static(pastaFront));
app.use(express.static(pastaFront));
app.get('/', (req, res) => res.redirect('/html/site/index.html'));

const cadastroRoutes = require('./site/routes/cadastro.routes');
const loginRoutes = require('./site/routes/login.routes');
const perfilRoutes = require('./hub/routes/perfil.routes');
const projetoRoutes = require('./hub/routes/perfil-projeto.routes');
const cadastrarProjetoRoutes = require('./hub/routes/cadastrar-projeto.routes');
const maquinasRoutes = require('./hub/routes/maquinas.routes');
const inicioHubRoutes = require('./hub/routes/inicio-hub.routes');
const conexoesRoutes = require('./hub/routes/conexoes.routes');

app.use('/api', cadastroRoutes);
app.use('/api', loginRoutes);
app.use('/api', perfilRoutes);
app.use('/api', projetoRoutes);
app.use('/api', cadastrarProjetoRoutes);
app.use('/api', maquinasRoutes);
app.use('/api', inicioHubRoutes);
app.use('/api', conexoesRoutes);

const pastaUploads = path.join(__dirname, '../../uploads');
app.use('/uploads', express.static(pastaUploads));

// Rota de API que não existe -> JSON (e não a página HTML padrão do Express)
app.use('/api', (req, res) => res.status(404).json({ mensagem: 'Rota não encontrada' }));

// Erros que escapam dos controllers (ex.: upload grande demais, JSON malformado)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        const mensagem = err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo muito grande' : 'Erro no envio do arquivo';
        return res.status(400).json({ mensagem });
    }
    if (err.status && err.status < 500) {
        return res.status(err.status).json({ mensagem: err.expose === false ? 'Requisição inválida' : err.message });
    }
    console.error(err);
    return res.status(500).json({ mensagem: 'Erro interno do servidor' });
});

module.exports = app;
