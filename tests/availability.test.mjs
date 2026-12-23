import {empty} from "../lib/calendar.types.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {dailyRoutine,freeWindows,minute} from "../lib/calendar.ts";

const db = {...empty, rules:[{date:"2026-11-30",start:"19:00",end:"07:00",before:120,after:120}]};
test("a rotina separa plantão do mês anterior, descanso e compromisso",()=>{
  const event={id:"1",title:"Consulta",start:"2026-12-01T14:00",end:"2026-12-01T15:00",allDay:false};
  const parts=dailyRoutine({...db,events:[event]},"2026-12-01");
  assert.deepEqual(parts.map(p=>[p.kind,p.end-p.start]),[["work",420],["rest",120],["free",300],["event",60],["free",540]]);
});
test("a janela livre atravessa a meia-noite e muda ao marcar folga",()=>{
  const a=minute("2026-12-01T09:00"), b=minute("2026-12-02T19:00");
  assert.deepEqual(freeWindows(db,a,b,false),[{start:a,end:b-120}]);
  assert.deepEqual(freeWindows({...db,leaves:["2026-12-02"]},a,b,false),[{start:a,end:b}]);
});
test("fim de semana limita as duas pontas da janela",()=>{
  const agenda={...db,leaves:["2026-12-04","2026-12-06"]};
  assert.deepEqual(freeWindows(agenda,minute("2026-12-04"),minute("2026-12-08"),true),
    [{start:minute("2026-12-05"),end:minute("2026-12-07")}]);
  assert.deepEqual(freeWindows(empty,minute("2026-12-04"),minute("2026-12-08"),false),[]);
});

test("Agora atravessa a meia-noite até o próximo preparo, plantão ou compromisso", async () => {
  const {currentPeriod,shifts} = await import("../lib/calendar.ts");
  const limit = minute("2026-12-08");
  function endAt(agenda, now) {
    return currentPeriod(agenda,minute(now),shifts(agenda,"2026-11-28","2026-12-09"),limit).end;
  }
  assert.equal(endAt(db,"2026-12-01T22:00"),minute("2026-12-02T17:00"));
  const noPrep={...db,rules:[{...db.rules[0],before:0}]};
  assert.equal(endAt(noPrep,"2026-12-01T22:00"),minute("2026-12-02T19:00"));
  assert.equal(endAt(db,"2026-12-02T23:00"),minute("2026-12-03T07:00"));
  const withLeave={...db,leaves:["2026-12-02"]};
  assert.equal(endAt(withLeave,"2026-12-01T22:00"),minute("2026-12-04T17:00"));
  const withEvent={...db,events:[{title:"Viagem",start:"2026-12-02T00:00",end:"2026-12-02T08:00"}]};
  assert.equal(endAt(withEvent,"2026-12-01T22:00"),minute("2026-12-02T00:00"));
});
