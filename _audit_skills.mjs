globalThis.window = {
  setTimeout,
  clearTimeout,
  dispatchEvent() {},
  crypto: { randomUUID: () => "test-id" }
};
globalThis.localStorage = {
  _d: {},
  getItem(k){ return this._d[k] ?? null; },
  setItem(k,v){ this._d[k]=String(v); },
  removeItem(k){ delete this._d[k]; }
};
globalThis.sessionStorage = globalThis.localStorage;
globalThis.CustomEvent = class CustomEvent { constructor(type){ this.type=type; } };
globalThis.indexedDB = { open(){ return { result:null, onupgradeneeded:null, onsuccess:null, onerror:null }; } };
globalThis.fetch = async () => ({ ok:false, status:500, json: async()=>({}) });

const { localReply, followUp, askModel } = await import("./src/modules/chat/index.js");
const { runConsultant } = await import("./src/modules/chat/pipeline.js");

const products = [
  { id:"1", name:"Симфония Нежности", category:"Браслет", price:10000, currency:"KZT", status:"available", stock:1, materials:"натуральный жемчуг", fit:"18" },
  { id:"2", name:"Вуаль Соблазна", category:"Чокер", price:20000, currency:"KZT", status:"available", stock:1, materials:"жемчуг Майорка", fit:"35" }
];

function check(name, cond, detail="") {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (detail ? " :: " + detail : ""));
}

check("price_skill", /10.?000|10000/.test(localReply("сколько стоит симфония нежности", products)), localReply("сколько стоит симфония нежности", products));
check("size_skill", /18/.test(localReply("какой размер у симфонии нежности", products)), localReply("какой размер у симфонии нежности", products));
check("materials_mayorka", /Майорка|не натуральн/i.test(localReply("вуаль соблазна натуральный жемчуг?", products)), localReply("вуаль соблазна натуральный жемчуг?", products));
check("advice_to_model", localReply("подбери под образ льва", products) === "", "empty means model");
check("followup_price", /₸|\$|₽|10000|10.?000/.test(followUp("а цена?", [
  {role:"user", text:"расскажи про симфонию нежности"},
  {role:"valentina", text:"Симфония Нежности — нежный браслет."},
  {role:"user", text:"а цена?"}
], products)), followUp("а цена?", [
  {role:"user", text:"расскажи про симфонию нежности"},
  {role:"valentina", text:"Симфония Нежности — нежный браслет."},
  {role:"user", text:"а цена?"}
], products));

// askModel body must not include system
const origFetch = globalThis.fetch;
let captured = null;
globalThis.fetch = async (url, opts) => {
  captured = JSON.parse(opts.body);
  return { ok:true, status:200, json: async() => ({ reply: "Ок, смотрю." }) };
};
await askModel([{ role:"user", text:"привет" }]);
const roles = (captured.messages||[]).map(m=>m.role);
check("askModel_no_system_role", !roles.includes("system"), JSON.stringify(roles));
globalThis.fetch = origFetch;

const empty = [];
check("empty_shop_local", localReply("что есть в наличии?", empty).length > 0, localReply("что есть в наличии?", empty));

const ans = await runConsultant({ text: "сколько стоит симфония нежности", history:[{role:"user", text:"сколько стоит симфония нежности"}], all: products, files:[] });
check("runConsultant_local_no_network", ans.role==="valentina" && /10.?000|10000/.test(ans.text), ans.text);
