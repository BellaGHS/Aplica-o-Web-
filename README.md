Aplicação web desenvolvida pelos alunos do 2º semestre do Instituto Mauá de Tecnologia como parte do Projeto Integrador.

## Como rodar

1. Restaure o dump do Neo4j (`hub-*.dump`) no Neo4j Desktop e inicie a instância.
2. Crie `backend/src/.env` (não vai para o git):
   ```
   DB_URI=neo4j://localhost:7687
   DB_USER=neo4j
   DB_PASSWORD="sua_senha"        # entre aspas se tiver # ou espaços
   DB_NAME=hub                    # nome do banco onde o dump foi restaurado
   AUTH_SECRET=um_texto_longo_e_aleatorio
   ```
3. `npm install` e `npm start` → http://localhost:3000
4. `npm test` roda os testes sem precisar do Neo4j (usa repositórios em memória).

Registros antigos sem coordenada: `node backend/scripts/preencher-localizacao.js`.

## Modelo do banco (Neo4j)

```
(:Usuario)-[:PERTENCE_A]->(:Instituicao {cnpj, razaoSocial})
(:Usuario)-[:CADASTROU]->(:Maquina)
(:Usuario)-[:CRIOU]->(:Projeto)
(:Cidade {nome, localizacao: point})-[:EM]->(:Estado {uf})
```

Máquinas, projetos e usuários guardam `cidade`, `estado` e `localizacao` (point copiado da Cidade).
A distância do início do hub é `point.distance` entre a cidade do perfil e a de cada item.

## Rotas da API (todas com `Authorization: Bearer <token>`, exceto cadastro/login/cidades)

| Método | Rota | O que faz |
|---|---|---|
| POST | `/api/cadastro` | cria usuário (CNPJ pode repetir: mesma instituição) |
| POST | `/api/login` | devolve `token` e `usuario` |
| GET/PUT | `/api/perfil` | dados do perfil (`localizacao` no formato "Cidade - UF") |
| POST | `/api/projetos` | cadastra projeto (só quem fornece projeto) |
| GET | `/api/projetos/meus` | projetos do usuário |
| GET/PUT/DELETE | `/api/projetos/:id` | ver / editar / apagar (editar e apagar só o dono) |
| POST | `/api/maquinas` | cadastra máquina (só quem fornece máquina) |
| GET | `/api/maquinas/minhas` | máquinas do usuário |
| GET/PUT/DELETE | `/api/maquinas/:id` | ver / editar (ex.: `{ "disponivel": false }`) / remover |
| GET | `/api/hub/inicio?q=&raioKm=` | lista por distância: projetos (p/ máquina) ou máquinas (p/ projeto) |
| GET | `/api/cidades?uf=SP` | cidades de uma UF |
