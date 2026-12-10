// Unidades já inativas sem data: grava "inativoDesde" = mês seguinte ao último mês com lançamento,
// para o histórico anterior voltar a aparecer. Sem nenhum lançamento, a unidade fica como estava.
// Uso: TABLES_CONNECTION="..." node deploy/inativas-data.js
const { TableClient } = require("../api/node_modules/@azure/data-tables");
const t = TableClient.fromConnectionString(process.env.TABLES_CONNECTION, "painelcs");
const pad = (n) => String(n).padStart(2, "0");
(async () => {
  const inativas = [];
  for await (const e of t.listEntities({ queryOptions: { filter: "PartitionKey eq 'unidade'" } })) {
    const d = JSON.parse(e.d || "{}");
    if (d.ativo === false && !d.inativoDesde) inativas.push({ id: e.rowKey, d });
  }
  const ultimo = {};
  const ano = new Date().getFullYear();
  for (let a = 2024; a <= ano + 1; a++) {
    for await (const e of t.listEntities({ queryOptions: { filter: `PartitionKey eq 'av-${a}'` } })) {
      const [uid, mm] = e.rowKey.split("__"); const ym = `${a}-${mm}`;
      if (!ultimo[uid] || ym > ultimo[uid]) ultimo[uid] = ym;
    }
  }
  for (const { id, d } of inativas) {
    const u = ultimo[id];
    if (!u) { console.log(`- ${d.cliente} · ${d.unidade} (${d.linha}): sem lançamentos, mantida oculta`); continue; }
    let [y, m] = u.split("-").map(Number); m++; if (m > 12) { m = 1; y++; }
    d.inativoDesde = `${y}-${pad(m)}`;
    await t.updateEntity({ partitionKey: "unidade", rowKey: id, d: JSON.stringify(d) }, "Merge");
    console.log(`- ${d.cliente} · ${d.unidade} (${d.linha}): inativa desde ${d.inativoDesde} (último lançamento ${u})`);
  }
  console.log(`Unidades inativas sem data: ${inativas.length}.`);
})().catch((e) => { console.error(e); process.exit(1); });
