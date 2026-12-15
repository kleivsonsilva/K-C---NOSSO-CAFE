import { firebaseConfig } from "./firebase-config.js";

const DIAS = ["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
const NOMES = ["Café da manhã","Almoço","Jantar"];
const MENU = [
 ["Iogurte com granola e banana","Arroz, feijão-preto, carne de boi cozida, salada, suco de limão","Inhame com carne de boi cozida"],
 ["Tapioca com ovo e mamão","Arroz, feijão-carioca, bisteca suína, salada, suco de maracujá","Cuscuz com charque e legumes"],
 ["Pão com queijo e ovo","Arroz, feijão-verde, galinha cozida, salada, suco de laranja","Macaxeira com carne de boi assada"],
 ["Tapioca com queijo, café com leite e fruta","Arroz, feijão-carioca, coxa de frango no forno, salada, suco de limão","Sopa de frango com legumes e macarrão"],
 ["Pão com queijo e vitamina de banana","Arroz, feijão-preto, fígado bovino, salada, suco de maracujá","Cuscuz com peixe"],
 ["Cuscuz com ovo e café com leite","Baião de dois, frango grelhado, salada, suco de acerola","Sanduíche de frango e vitamina"],
 ["Tapioca com queijo, ovo e fruta","Arroz, macarrão, feijão, frango assado, salada","Sopa de carne com legumes"]
];
const $ = id => document.getElementById(id);
const hoje = new Date();
let dia = (hoje.getDay() + 6) % 7, pessoa = "Eu", dados = {}, cardapio = {}, editando = null, salvar, gravarMenu;

// data (AAAA-MM-DD) do dia escolhido na semana atual
function data(i){
  const d = new Date(hoje); d.setDate(d.getDate() - (d.getDay()+6)%7 + i);
  return d.toLocaleDateString("sv-SE");
}
function el(tag, texto, pai){
  const e = document.createElement(tag); e.textContent = texto; pai.append(e); return e;
}
function botao(texto, ativo, acao, pai){
  const b = el("button", texto, pai); b.setAttribute("aria-pressed", ativo); b.onclick = acao;
}
const itens = () => cardapio[`${dia}_${pessoa}`] ?? NOMES.map((nome,m) => ({id:String(m), nome, comida:MENU[dia][m]}));
const trocar = lista => { editando = null; gravarMenu(`${dia}_${pessoa}`, {itens:lista}); desenhar(); };
function formulario(item, pai){
  const n = el("input","",pai), c = el("input","",pai);
  n.value = item?.nome || ""; n.placeholder = "Refeição (ex.: Lanche)";
  c.value = item?.comida || ""; c.placeholder = "Alimentos";
  const nav = el("nav","",pai);
  botao(item ? "Salvar" : "Inserir", false, () => {
    const novo = {id:item?.id || String(Date.now()), nome:n.value.trim(), comida:c.value.trim()};
    if(!novo.nome || !novo.comida) return alert("Preencha a refeição e os alimentos.");
    trocar(item ? itens().map(x => x.id===item.id ? novo : x) : [...itens(), novo]);
  }, nav);
  if(item) botao("Cancelar", false, () => {editando=null; desenhar()}, nav);
}
function desenhar(){
  $("pessoas").replaceChildren(); $("dias").replaceChildren(); $("refeicoes").replaceChildren();
  ["Eu","Esposa"].forEach(p => botao(p, p===pessoa, () => {pessoa=p; editando=null; desenhar()}, $("pessoas")));
  DIAS.forEach((n,i) => botao(n.slice(0,3), i===dia, () => {dia=i; editando=null; desenhar()}, $("dias")));
  let feitas = 0;
  itens().forEach(item => {
    const nome = item.nome, id = `${data(dia)}_${pessoa}_${item.id}`, r = dados[id] || {};
    const a = el("article","",$("refeicoes")); a.className = r.status || "";
    el("h2", nome, a); if(editando===item.id) return formulario(item, a);
    el("p", item.comida, a);
    const nav = el("nav","",a);
    botao("✔ Fiz", r.status==="ok", () => salvar(id,{status:"ok"}), nav);
    botao("✘ Não fiz", r.status==="no", () => salvar(id,{status:"no",comeu:r.comeu||""}), nav);
    if(r.status==="ok") feitas++;
    if(r.status==="no"){
      el("div", `Não fiz: ${nome.toLowerCase()} (${item.comida}). O que comeu?`, a);
      const i = el("input","",a); i.value = r.comeu || ""; i.placeholder = "Ex.: pão com ovo";
      i.onchange = () => salvar(id,{status:"no",comeu:i.value.trim()});
    }
    const acoes = el("nav","",a);
    botao("Alterar", false, () => {editando=item.id; desenhar()}, acoes);
    botao("Excluir", false, () => { if(confirm(`Excluir ${nome} de ${DIAS[dia]}?`)) trocar(itens().filter(x => x.id!==item.id)); }, acoes);
  });
  const novo = el("article","",$("refeicoes")); el("h2","Inserir refeição",novo); formulario(null, novo);
  $("resumo").textContent = `${DIAS[dia]}: ${feitas} de ${itens().length} refeições seguidas (${pessoa}).`;
}

const redesenhar = () => { if(!editando && document.activeElement?.tagName !== "INPUT") desenhar(); };

if(!firebaseConfig.apiKey){
  const ler = k => { try{ return JSON.parse(localStorage.getItem(k)) || {}; }catch{ return {}; } };
  const guardar = (k,o) => { try{ localStorage.setItem(k,JSON.stringify(o)); }catch{} };
  dados = ler("cardkc"); cardapio = ler("cardkc-menu");
  salvar = (id,v) => { dados[id]=v; guardar("cardkc",dados); desenhar(); };
  gravarMenu = (id,v) => { cardapio[id]=v.itens; guardar("cardkc-menu",cardapio); };
  $("status").textContent = "Salvando só neste aparelho (Firebase não configurado).";
  desenhar();
} else {
  const base = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
  const [{initializeApp}, F] = await Promise.all(["app","firestore"].map(n => import(base+n+".js")));
  const db = F.getFirestore(initializeApp(firebaseConfig));
  const erro = e => $("status").textContent = "Erro no Firebase: " + e.code;
  salvar = (id,v) => { F.setDoc(F.doc(db,"registros",id), v).catch(erro); };
  gravarMenu = (id,v) => { F.setDoc(F.doc(db,"cardapio",id), v).catch(erro); };
  F.onSnapshot(F.collection(db,"registros"), s => {
    dados = {}; s.forEach(d => dados[d.id] = d.data());
    $("status").textContent = "Sincronizado"; redesenhar();
  }, erro);
  F.onSnapshot(F.collection(db,"cardapio"), s => {
    cardapio = {}; s.forEach(d => cardapio[d.id] = d.data().itens); redesenhar();
  }, erro);
}
