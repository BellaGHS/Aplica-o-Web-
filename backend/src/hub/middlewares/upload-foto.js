const criarUploadImagem = require('./upload-imagem');

// Foto de perfil: uploads/perfis, até 5 MB
module.exports = criarUploadImagem('perfis');
