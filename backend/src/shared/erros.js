// Erro que já carrega o código HTTP. Os controllers leem o "status" para responder.
function erro(status, mensagem) {
    const e = new Error(mensagem);
    e.status = status;
    return e;
}

// Resposta padrão dos controllers: erro "nosso" (com status) ou 500.
function responderErro(err, res) {
    if (err.status) return res.status(err.status).json({ mensagem: err.message });
    console.error(err);
    return res.status(500).json({ mensagem: 'Erro interno do servidor' });
}

const textoPreenchido = (v, min = 1) => typeof v === 'string' && v.trim().length >= min;

module.exports = { erro, responderErro, textoPreenchido };
