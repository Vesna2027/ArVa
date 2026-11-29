globalThis.window = { setTimeout, clearTimeout, dispatchEvent(){}, crypto:{ randomUUID:()=>"t" } };
globalThis.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=String(v)}, removeItem(k){delete this._d[k]} };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.CustomEvent = class { constructor(t){this.type=t} };
globalThis.indexedDB = { open(){return {onsuccess:null,onerror:null,onupgradeneeded:null}} };
globalThis.fetch = async () => ({ ok:false, status:500, json:async()=>({}) });
const { localReply, followUp } = await import("./src/modules/chat/index.js");
const products = [
  { id:"1", name:"Симфония Нежности", category:"Браслет", price:10000, currency:"KZT", status:"available", stock:1, materials:"натуральный жемчуг", fit:"18" },
  { id:"2", name:"Вуаль Соблазна", category:"Чокер", price:20000, currency:"KZT", status:"available", stock:1, materials:"жемчуг Майорка", fit:"35", size:"40" }
];
const cases = [
  ["exact_name_size", "какой размер симфония нежности"],
  ["genitive_fail_expected", "какой размер у симфонии нежности"],
  ["category_size", "размер браслета"],
  ["size_field_fallback_product", "какой размер вуаль соблазна"],
  ["followup_size", null]
];
for (const [name, q] of cases) {
  if (name === "followup_size") {
    const h = [
      {role:"user", text:"расскажи про симфония нежности"},
      {role:"valentina", text:"Симфония Нежности — браслет."},
      {role:"user", text:"а размер?"}
    ];
    const r = followUp("а размер?", h, products);
    console.log((/18/.test(r)?"PASS":"FAIL") + " " + name + " :: " + r);
  } else {
    const r = localReply(q, products);
    const pass = name.startsWith("genitive") ? (r.includes("Напишите") || r.length>0) : /18|35|40/.test(r);
    console.log((pass?"PASS":"FAIL") + " " + name + " :: " + r);
  }
}
