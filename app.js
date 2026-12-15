import { firebaseConfig } from "./firebase-config.js";

const DIAS = ["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
const $ = id => document.getElementById(id);
const hoje = new Date();
let dia = (hoje.getDay() + 6) % 7, dados = {}, cardapio = {}, editando = null, salvar, gravarMenu;

function dataDe(i){
  const d = new Date(hoje); d.setDate(d.getDate() - (d.getDay()+6)%7 + i); return d;
}
function el(tag, texto, pai, classe){
  const e = document.createElement(tag); e.textContent = texto; if(classe) e.className = classe; pai.append(e); return e;
}
function botao(texto, acao, pai, classe){
  const b = el("button", texto, pai, classe); b.onclick = acao; return b;
}
const itens = () => cardapio[`${dia}_casal`] || [];
const trocar = lista => { editando = null; gravarMenu(`${dia}_casal`, {itens:lista}); desenhar(); };
function formulario(item, pai){
  const n = el("input","",pai), c = el("input","",pai);
  n.value = item?.nome || ""; n.placeholder = "Refeição (ex.: Café da manhã)";
  c.value = item?.comida || ""; c.placeholder = "O que vamos comer";
  const linha = el("div","",pai,"linha");
  botao(item ? "Salvar" : "Inserir", () => {
    const novo = {id:item?.id || String(Date.now()), nome:n.value.trim(), comida:c.value.trim()};
    if(!novo.nome || !novo.comida) return alert("Preencha a refeição e os alimentos.");
    trocar(item ? itens().map(x => x.id===item.id ? novo : x) : [...itens(), novo]);
  }, linha, "principal");
  if(item) botao("Cancelar", () => {editando=null; desenhar()}, linha);
}
function desenhar(){
  $("dias").replaceChildren(); $("refeicoes").replaceChildren();
  DIAS.forEach((nome,i) => {
    const b = botao(nome.slice(0,3), () => {dia=i; editando=null; desenhar()}, $("dias"));
    b.setAttribute("aria-pressed", i===dia); el("small", dataDe(i).getDate(), b);
  });
  let feitas = 0;
  itens().forEach(item => {
    const id = `${dataDe(dia).toLocaleDateString("sv-SE")}_casal_${item.id}`, r = dados[id] || {};
    const a = el("article","",$("refeicoes"), r.status || "");
    if(editando===item.id) return formulario(item, a);
    el("h2", item.nome, a); el("p", item.comida, a);
    const st = el("div","",a,"linha status");
    botao("Fizemos", () => salvar(id,{status:"ok"}), st, "ok").setAttribute("aria-pressed", r.status==="ok");
    botao("Não fizemos", () => salvar(id,{status:"no",comeu:r.comeu||""}), st, "no").setAttribute("aria-pressed", r.status==="no");
    if(r.status==="ok") feitas++;
    if(r.status==="no"){
      el("p", `Não fizemos: ${item.nome} (${item.comida}). O que comemos?`, a);
      const i = el("input","",a); i.value = r.comeu || ""; i.placeholder = "Ex.: pão com ovo";
      i.onchange = () => salvar(id,{status:"no",comeu:i.value.trim()});
    }
    const acoes = el("div","",a,"linha acoes");
    botao("Alterar", () => {editando=item.id; desenhar()}, acoes);
    botao("Excluir", () => { if(confirm(`Excluir ${item.nome} de ${DIAS[dia]}?`)) trocar(itens().filter(x => x.id!==item.id)); }, acoes);
  });
  const total = itens().length;
  $("resumo").textContent = total ? `${DIAS[dia]}: ${feitas} de ${total} refeições feitas` : "";
  if(!total) el("p", `Nada planejado para ${DIAS[dia]}. Insiram a primeira refeição.`, $("refeicoes"), "vazio");
  const d = el("details","",$("refeicoes")); d.open = !total;
  el("summary","Inserir refeição",d); formulario(null, d);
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
