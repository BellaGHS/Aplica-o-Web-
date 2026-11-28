// Apaga do disco um arquivo enviado antes (ex.: foto de perfil trocada ou removida).
const fs = require('fs');
const path = require('path');

const PASTA_UPLOADS = path.join(__dirname, '../../../uploads');

// caminho = como fica salvo no banco, ex.: "/uploads/perfis/abc.png"
function apagarUpload(caminho, subpasta) {
    if (typeof caminho !== 'string' || !caminho.startsWith(`/uploads/${subpasta}/`)) return;

    const pasta = path.join(PASTA_UPLOADS, subpasta);
    const arquivo = path.join(pasta, path.basename(caminho)); // basename impede sair da pasta ("../")

    fs.unlink(arquivo, () => {}); // se não existir mais, tudo bem
}

module.exports = { apagarUpload };
