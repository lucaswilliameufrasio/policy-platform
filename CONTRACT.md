# Cacique — contrato de publicação v0

O Cacique traduz a política de negócio do [Tucano](https://github.com/lucaswilliameufrasio/ai-governance)
para artefatos específicos. O primeiro destino é [Guará](https://github.com/lucaswilliameufrasio/guara-authz).
O adaptador local `guara.cjs` publica snapshots e substitui as regras
diretas de um nó via SDK Node do Guará. Não há servidor de publicação.

## Subconjunto estático

Cada domínio de confiança tem banco, sequência de versões e dicionário
próprios. Mapear identidade autenticada para `node: u32` e o par exato
recurso/ação para `cap: u32`. Dicionários versionados e imutáveis, sem
reutilizar IDs. Não aceitar IDs vindos diretamente do modelo. Publicar
snapshot completo com versão positiva crescente (`i64`); pais antes dos
filhos, sem ciclos nem IDs repetidos. Um rollback gera versão nova.

```json
{
  "version": 7,
  "nodes": [
    {"id":1,"parents":[],"grants":[10,11],"bans":[]},
    {"id":2,"parents":[],"grants":[],"bans":[11]},
    {"id":3,"parents":[1,2],"grants":[11],"bans":[]}
  ]
}
```

Este JSON ilustra o mapeamento para `Engine::publish`; não é uma API HTTP.
O nó 3 pode 10, mas não 11, mesmo com concessão local. A versão 8 remove
10 da raiz 1: o nó 3 perde 10. Rejeitar leitura da versão 7 quando exigida
8. Falha de publicação conserva a versão anterior; divergência entre a
versão do dicionário e a observada bloqueia a operação até ressincronizar.

```js
const sdk = require('../guara-authz/sdk/guara.cjs');
const api = require('./guara.cjs').publisher(sdk, '../guara-authz/target/release/guara', 'lab.sqlite');
api.publish(snapshot); // objeto acima
api.replace({base:7, version:8, node:1, grants:[11], bans:[]});
```

Mudança de pais sem republicar: `Engine::replace_parents` e
`Postgres::replace_parents` no Guará, e `reparent` no adaptador local
(`api.reparent({base, version, node, parents})`). Ciclos são rejeitados sem mudar a versão.

O chamador fornece um artefato validado e mantém a relação entre
`(versão, nó, capacidade, efeito)` e as políticas originais. A atualização
substitui os dois conjuntos de permissões; não envia apenas o item a remover.
Para reproduzir com o Tucano, no checkout irmão `guara-authz`, execute
`cargo build --locked --release --bin guara` e `node sdk/pilot.cjs --integration`.

## Garantias para um adaptador

- Validar esquema, contexto confiável e vínculos antes de produzir artefatos.
  Bloquear condições que o destino não representa. Limite de gasto fica no
  componente de reserva, não em um bit de permissão.
- Comparar em memória, híbrido e disco. Em Cedar, repetir com `permit` e
  `forbid` herdados. Verificar os mesmos resultados com caminhos duplicados,
  revogação, principal desconhecido e proibição global.
- Registrar versão pretendida, aplicada, hash do conteúdo e vínculo de cada
  regra à origem. O modo de armazenamento é configuração local do executor,
  nunca altera o hash da política. Só promover após confirmar a versão.

Referências da AWS: [biblioteca de versões](https://github.com/aws-samples/sample-agentic-ai-control-plane/blob/ebc6b55598614d2f1fee045ba8e132f884fdc860/packages/api/routes/policy-library.ts),
[validação do contexto](https://github.com/aws-samples/sample-agentic-ai-control-plane/blob/ebc6b55598614d2f1fee045ba8e132f884fdc860/packages/policy/src/mapper.ts)
e [reconciliação](https://github.com/aws-samples/sample-agentic-ai-control-plane/blob/ebc6b55598614d2f1fee045ba8e132f884fdc860/packages/api/routes/tool-policy-stores/sync-and-templates.ts).
