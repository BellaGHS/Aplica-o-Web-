// Cria um middleware de upload de imagem (multer) que salva em uploads/<pasta>.
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

function criarUploadImagem(pasta, tamanhoMaximoMb = 5) {
    const destino = path.join(__dirname, '../../../../uploads', pasta);
    fs.mkdirSync(destino, { recursive: true });

    return multer({
        storage: multer.diskStorage({
            destination: (req, arquivo, callback) => callback(null, destino),
            filename: (req, arquivo, callback) => {
                const extensao = path.extname(arquivo.originalname).toLowerCase();
                callback(null, crypto.randomUUID() + extensao);
            },
        }),
        limits: { fileSize: tamanhoMaximoMb * 1024 * 1024 },
        fileFilter: (req, arquivo, callback) => {
            if (arquivo.mimetype.startsWith('image/')) return callback(null, true);
            const e = new Error('Envie apenas arquivos de imagem.');
            e.status = 400;
            callback(e);
        },
    });
}

module.exports = criarUploadImagem;
