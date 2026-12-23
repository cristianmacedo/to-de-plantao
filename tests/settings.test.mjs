import { test } from "node:test";
import assert from "node:assert/strict";
import { loadRules, saveRules } from "../lib/settings.ts";

function storage() {
  const values = new Map();
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}
const rule = {date:"2026-11-27",start:"19:00",end:"07:00",before:120,after:0};
test("primeiro acesso fica pendente até configurar a escala", () => {
  const local = storage();
  assert.deepEqual(loadRules(local), []);
  assert.equal(local.values.size, 0);
  saveRules(local, [rule]);
  assert.deepEqual(loadRules(local), [rule]);
});
test("migração descarta dados de simulação e mantém só configurações válidas", () => {
  const local = storage();
  local.setItem("todeplantao.agenda.v1",JSON.stringify({rules:[{...rule,note:"privado"},{...rule,date:"2026-02-31"}],events:["consulta"],leaves:{},adjustments:[]}));
  assert.deepEqual(loadRules(local), [rule]);
  assert.deepEqual([...local.values.values()].map(JSON.parse), [{rules:[rule]}]);
});
test("reabre uma escala 24×72 com o mesmo ciclo",()=>{
  const local=storage();
  const selected={...rule,end:rule.start,work:1,off:3};
  saveRules(local,[selected]);
  assert.deepEqual(loadRules(local),[selected]);
});

test("salvar a escala preserva as folgas locais e vice-versa", async () => {
  const {saveLeaves,loadLeaves}=await import("../lib/settings.ts");
  const local=storage();
  saveRules(local,[rule]);
  saveLeaves(local,[rule.date]);
  assert.deepEqual(loadRules(local),[rule]);
  saveRules(local,[{...rule,after:60}]);
  assert.deepEqual(loadLeaves(local),[rule.date]);
});
