// Junta as linhas Fisio e Quiro em "Fisio/Quiro" (unidades e equipe). Pode rodar de novo sem efeito.
// Uso: TABLES_CONNECTION="..." node deploy/migrar-fisio-quiro.js
const { TableClient } = require("../api/node_modules/@azure/data-tables");
const t = TableClient.fromConnectionString(process.env.TABLES_CONNECTION, "painelcs");
const NOVA = "Fisio/Quiro", VELHAS = ["Fisio", "Quiro"];
const troca = (arr) => [...new Set((arr || []).map((x) => (VELHAS.includes(x) ? NOVA : x)))];
(async () => {
  let u = 0, l = 0;
  for await (const e of t.listEntities({ queryOptions: { filter: "PartitionKey eq 'unidade'" } })) {
    const d = JSON.parse(e.d || "{}");
    if (VELHAS.includes(d.linha)) { d.linha = NOVA; await t.updateEntity({ partitionKey: e.partitionKey, rowKey: e.rowKey, d: JSON.stringify(d) }, "Merge"); u++; }
  }
  for await (const e of t.listEntities({ queryOptions: { filter: "PartitionKey eq 'lider'" } })) {
    const d = JSON.parse(e.d || "{}");
    const a = troca(d.linhas), c = troca(d.coordenaLinhas);
    if (JSON.stringify(a) !== JSON.stringify(d.linhas || []) || JSON.stringify(c) !== JSON.stringify(d.coordenaLinhas || [])) {
      d.linhas = a; d.coordenaLinhas = c;
      await t.updateEntity({ partitionKey: e.partitionKey, rowKey: e.rowKey, d: JSON.stringify(d) }, "Merge"); l++;
    }
  }
  console.log(`Migração Fisio/Quiro: ${u} unidades e ${l} pessoas da equipe atualizadas.`);
})().catch((e) => { console.error(e); process.exit(1); });
