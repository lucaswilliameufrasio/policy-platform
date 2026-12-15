# Cacique — plataforma de políticas

[Contrato v0 de integração com Guará e Tucano](CONTRACT.md)

Objetivo: editar políticas uma vez, simular impacto e publicar apenas nos
destinos que preservem a decisão. O repositório contém os experimentos da
primeira rodada, não um compilador pronto. O motor Rust está em
`authz-graph-poc` (primeira PoC `0396a228232d2d38f7406e082bfeccc0146be56b`).
O primeiro consumidor previsto é `ai-governance`.

## Contrato proposto

Editor ou Git → representação tipada → validação → análise de dependências e
conflitos → plano por destino → simulação diferencial → versão e distribuição.
Cada regra deve preservar id, origem, versão, sujeito, recurso, ação, efeito,
condições e atributos obrigatórios. Ausência de permissão implica negação;
proibições prevalecem. Contexto inválido ou erro crítico impede a autorização.
Fatos de identidade e grupo vêm de fonte confiável, nunca do texto do agente.

| Destino em estudo | Escopo a testar |
|---|---|
| Cedar | Grupos, atributos tipados, `permit` e `forbid` |
| Motor local | Herança estática em DAG, revogação e explicação |
| OpenFGA / SpiceDB | Relações, caminhos alternativos, exclusões e consistência |
| OPA / Casbin | Tradução explícita de efeito, prioridade e valores ausentes |

Não descartar uma condição incompatível: bloquear a publicação ou exigir um
componente externo identificado no plano. Orçamento requer reserva e liquidação;
aprovação humana exige estado e expiração. O plano deve listar quem ganha ou
perde acesso, justificativa e teste de regressão. Comparar versão desejada
e aplicada; rollback também precisa de validação contra revogações posteriores.

## Resultados de 15/12/2026

Ryzen 9 7900, Linux, Node 26.13.1, Cedar WASM 4.15.0, local, sem rede.
Fontes e logs originais: [experiments/cedar](experiments/cedar).
Em `cedar.cjs`, 120 consultas de aquecimento e 360 medidas por caso,
alternando leitura, produção, escrita e recurso desconhecido. Políticas
pré-processadas. Cada partição preserva a proibição de produção.

| Permissões | p95 completo (ms) | p95 blocos de até 100 (ms) |
|---:|---:|---:|
|1|0,058|0,035|
|10|0,053|0,047|
|100|0,216|0,238|
|1.000|2,002|0,210|
|10.000|20,755|0,219|
|30.000|67,356|0,283|

`compact.cjs`: 100 mil permissões explícitas deram 207,44 ms p95.
Com uma regra de grupo e um vetor local de 100 milhões de indicadores,
0,044 ms p95. Isso mede consulta a um conjunto simples, não 100 milhões de
políticas. `local.cjs` usa 16 bytes por registro: 50 milhões ocuparam
800 MB de dados brutos. O endereço calculado diretamente não generaliza
para expressões arbitrárias. Uma cadeia de 1.000 níveis levou 315 ms em
uma chamada WASM com preparação; comparar com o Cedar nativo separando
preparação da consulta, conforme o repositório do motor.

`parity.cjs`: 384 combinações por variante (grupos, ação, tenant,
produção e revogação). Zero divergências na versão validada. Remover as
proibições deliberadamente gerou 31 permissões indevidas; omitir a validação
de tipos e presença gerou 105. Não são taxas estimadas de falha em produção.
Próximo passo: gerar casos diferenciais antes de permitir cada transformação.

## Reproduzir

```sh
cd experiments/cedar
sha256sum -c SHA256SUMS
npm ci --ignore-scripts --no-audit --no-fund
node parity.cjs
node cedar.cjs
node compact.cjs
node local.cjs
```

O último script também contém as simulações de orçamento e cache extraídas
em `ai-governance`. Os tempos variam; não sobrescrever os logs originais.
