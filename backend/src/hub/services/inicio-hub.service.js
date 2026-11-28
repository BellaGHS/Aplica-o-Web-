// Início do hub: quem fornece MÁQUINA vê PROJETOS; quem fornece PROJETO vê MÁQUINAS disponíveis.
// A lista vem ordenada pela distância entre a cidade do perfil e a cidade de cada item.
const usuarios = require('../../shared/repositories/usuarios.repository');
const projetos = require('../../shared/repositories/projetos.repository');
const maquinas = require('../../shared/repositories/maquinas.repository');
const { montarProjeto } = require('./perfil-projeto.service');
const { montarMaquina } = require('./maquinas.service');
const { erro } = require('../../shared/erros');

async function listar(usuarioId, { q, raioKm } = {}) {
    const usuario = await usuarios.buscarPorId(usuarioId);
    if (!usuario) throw erro(404, 'Usuário não encontrado');

    let raio = null;
    if (raioKm !== undefined && raioKm !== '') {
        raio = Number(raioKm);
        if (!Number.isFinite(raio) || raio <= 0) throw erro(400, 'Raio inválido');
    }

    const filtros = {
        usuarioId,
        busca: typeof q === 'string' && q.trim() ? q.trim().toLowerCase() : null,
        raioKm: raio,
        limite: 50,
    };

    const veProjetos = usuario.fornece === 'maquina';
    const encontrados = veProjetos
        ? await projetos.listarProximos(filtros)
        : await maquinas.listarProximas(filtros);

    const montar = veProjetos ? montarProjeto : montarMaquina;

    return {
        tipoLista: veProjetos ? 'projetos' : 'maquinas',
        origem: {
            localizacao: usuario.localizacao || '',
            // sem cidade + UF no perfil não dá para calcular distância
            temPonto: Boolean(usuario.temPonto),
        },
        itens: encontrados.map((item) => ({
            ...montar(item),
            distanciaKm: item.distanciaKm ?? null,
            dono: item.dono || null,
        })),
    };
}

module.exports = { listar };
