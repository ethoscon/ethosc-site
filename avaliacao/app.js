// ETHOS · Sistema de Avaliação
// Configuração pública (não são segredos): ID do cliente OAuth e ID da planilha do Tally RW5PWv.
const CLIENT_ID='785053273037-j0hkjcifpdgm880e6dnb0g6ri9jino0v.apps.googleusercontent.com';
const PLANILHA_TALLY='1R5EFPzptpsArjxQaZcHqi_YNafY7bj02vFpIC_6bv6A';
const ABA_TALLY='Página1';
const PASTA='ETHOS – Avaliações';
const SCOPES='https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file';
const VERSAO='2026-12-16b';

let token=null,linhas=[],cab=[],LMS=null,atual=null,calc={},historico=[],baseP=null,idAv=null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=v=>{if(v===''||v==null)return null;const n=parseFloat(String(v).replace(',','.'));return isNaN(n)?null:n};
const r1=x=>x==null||isNaN(x)?'':x.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
const r2=x=>x==null||isNaN(x)?'':x.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const media=a=>{a=a.filter(x=>x!=null);return a.length?a.reduce((s,x)=>s+x,0)/a.length:null};

fetch('dados/oms2007_lms.json').then(r=>r.json()).then(j=>LMS=j);

// ---------- Login ----------
let tc;
(function initGIS(){if(!window.google||!google.accounts)return setTimeout(initGIS,200);
  tc=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:SCOPES,callback:r=>{
    if(r.error){$('erro').textContent='Não foi possível entrar: '+r.error;return}
    if(!google.accounts.oauth2.hasGrantedAllScopes(r,...SCOPES.split(' '))){$('erro').textContent='Autorize o acesso às planilhas e ao Drive para usar o sistema.';return}
    token=r.access_token;carregar()}})})();
$('entrar').onclick=()=>tc&&tc.requestAccessToken({prompt:''});
$('sair').onclick=()=>{if(token)google.accounts.oauth2.revoke(token);location.reload()};

async function api(url,opt={}){opt.headers=Object.assign({Authorization:'Bearer '+token},opt.headers||{});
  const r=await fetch(url,opt);if(r.status===401){alert('A sessão expirou. Entre de novo (o rascunho fica guardado).');throw new Error('401')}
  if(!r.ok)throw new Error(r.status+' '+(await r.text()).slice(0,200));return r.status===204?null:r.json()}

async function carregar(){
  try{const j=await api(`https://sheets.googleapis.com/v4/spreadsheets/${PLANILHA_TALLY}/values/${encodeURIComponent(ABA_TALLY)}`);
    cab=(j.values||[])[0]||[];
    linhas=(j.values||[]).slice(1).map(v=>Object.fromEntries(cab.map((c,i)=>[c,(v[i]||'').trim()]))).filter(a=>a['Nome completo']);
    linhas.sort((a,b)=>(b['Submitted at']||'').localeCompare(a['Submitted at']||''));
  }catch(e){$('erro').textContent='Sem acesso à planilha do Tally ('+e.message+'). Entre com a conta dona da planilha.';return}
  $('login').classList.add('hide');$('lista').classList.remove('hide');$('sair').classList.remove('hide');
  $('who').textContent=linhas.length+' inscrições';renderLista();
  baseP=base().catch(e=>console.warn('base',e));
}

// ---------- Cadastro (Tally) ----------
const C=(a,k)=>a[k]||'';
function parseData(s){if(!s)return null;let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return new Date(+m[1],m[2]-1,+m[3]);
  m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return new Date(+m[3],m[2]-1,+m[1]);return null}
function idade(nasc,ref){if(!nasc||!ref)return null;let anos=ref.getFullYear()-nasc.getFullYear(),meses=ref.getMonth()-nasc.getMonth();
  if(ref.getDate()<nasc.getDate())meses--;if(meses<0){anos--;meses+=12}return{anos,meses,totalMeses:anos*12+meses}}
function sexo(a){const s=C(a,'Sexo').toLowerCase();return s.startsWith('m')?'masculino':s.startsWith('f')?'feminino':null}
function faixa(anos){if(anos==null)return null;if(anos<5)return'FORA (menor de 5)';if(anos<=9)return'CRIANÇA';if(anos<=19)return'ADOLESCENTE';if(anos<=59)return'ADULTO';return'IDOSO'}
const neg=s=>/^(não|nao|nenhum|nenhuma|-)?\s*$/i.test(s);
function alertas(a){const out=[];
  for(let i=1;i<=7;i++){const k=cab.find(c=>c.startsWith(i+'. '));if(k&&/^sim/i.test(C(a,k)))out.push(['bad','PAR-Q+ '+i+': sim'])}
  if(/^sim/i.test(C(a,'Está grávida ou teve bebê nos últimos 12 meses?')))out.push(['bad','Gestação/pós-parto']);
  const doen=C(a,'Doenças diagnosticadas');if(doen&&!/nenhuma/i.test(doen))out.push(['warn','Doenças: '+doen]);
  for(const [k,l] of [['Lesões ou dores atuais','Lesão/dor'],['Remédios e suplementos de uso contínuo','Uso contínuo'],['Cirurgias','Cirurgias']]){const v=C(a,k);if(v&&!neg(v))out.push(['warn',l+': '+v])}
  return out}
const especial=a=>alertas(a).some(x=>x[0]==='bad');

function renderLista(){const q=$('busca').value.toLowerCase();
  $('alunos').innerHTML=linhas.filter(a=>C(a,'Nome completo').toLowerCase().includes(q)).map(a=>{
    const id=idade(parseData(C(a,'Data de nascimento')),new Date());const f=id?faixa(id.anos):'?';
    const hs=historico.filter(h=>h.submission===C(a,'Submission ID')),n=hs.filter(h=>h.status!=='em andamento').length,and=hs.some(h=>h.status==='em andamento');
    return `<div class="row" data-i="${linhas.indexOf(a)}"><span class="nm">${esc(C(a,'Nome completo'))}</span>
    <span class="tag">${f}${id?' · '+id.anos+' a':''}</span><span class="tag">${esc(C(a,'Sexo'))}</span>
    ${especial(a)?'<span class="tag bad">condição especial</span>':''}${and?'<span class="tag warn">avaliação em andamento</span>':''}${n?`<span class="tag ok">${n} avaliação(ões)</span>`:and?'':'<span class="tag warn">aguardando avaliação</span>'}
    <span class="muted">${esc(C(a,'Submitted at').slice(0,10))}</span></div>`}).join('')||'<p class="muted">Nenhuma inscrição.</p>';
  document.querySelectorAll('.row').forEach(r=>r.onclick=()=>abrir(linhas[+r.dataset.i]))}
$('busca').oninput=renderLista;

// ---------- Formulário ----------
const PER=[['pescoco','Pescoço'],['ombro','Ombro'],['torax','Tórax'],['cintura','Cintura'],['abdomen','Abdômen'],['quadril','Quadril'],
 ['bracoD','Braço relaxado D'],['bracoE','Braço relaxado E'],['bracoCD','Braço contraído D'],['bracoCE','Braço contraído E'],
 ['antebD','Antebraço D'],['antebE','Antebraço E'],['coxaD','Coxa D'],['coxaE','Coxa E'],['pantD','Panturrilha D'],['pantE','Panturrilha E']];
$('gPer').innerHTML=PER.map(([k,l])=>`<div><label>${l}</label><input type="number" step="0.1" data-k="per_${k}" data-min="15" data-max="200"></div>`).join('');
const DOB_ADULTO=[['peitoral','Peitoral'],['axilar','Axilar média'],['triceps','Tríceps'],['subescapular','Subescapular'],['abdominal','Abdominal'],['suprailiaca','Supraíliaca'],['coxa','Coxa']];
const DOB_JOVEM=[['triceps','Tríceps'],['panturrilha','Panturrilha medial']];

function campos(){const o={};document.querySelectorAll('#ficha [data-k]').forEach(el=>{if(el.closest('.card.off'))return;o[el.dataset.k]=el.type==='checkbox'?(el.checked?'1':''):el.value});return o}
function preencher(o){document.querySelectorAll('#ficha [data-k]').forEach(el=>{if(el.dataset.k in o){if(el.type==='checkbox')el.checked=o[el.dataset.k]==='1';else el.value=o[el.dataset.k]}})}
const chaveRasc=a=>'ethos-rascunho-'+C(a,'Submission ID');

async function abrir(a){atual=a;$('lista').classList.add('hide');$('ficha').classList.remove('hide');window.scrollTo(0,0);
  $('fNome').textContent=C(a,'Nome completo');
  const cs=[['Nascimento','Data de nascimento'],['Sexo','Sexo'],['Menor de 18','Você tem menos de 18 anos?'],['Responsável','Nome completo do responsável'],
    ['Plano','Qual plano você quer contratar?'],['Avaliação','Como vai ser a sua avaliação?'],['Pacote','Avaliação física'],['Treina hoje','Você treina hoje?'],
    ['Objetivo principal','Objetivo principal'],['Objetivo secundário','Objetivo secundário'],['Menstrua','Você menstrua?'],['Última menstruação','Data da última menstruação']];
  $('fDados').innerHTML=cs.filter(([l,k])=>C(a,k)).map(([l,k])=>`<b>${l}</b><span>${esc(C(a,k))}</span>`).join('');
  const pq=cab.filter(c=>/^[1-7]\. /.test(c));$('fParq').innerHTML=pq.map(k=>`<b>${esc(k)}</b><span class="${/^sim/i.test(C(a,k))?'tag bad':''}">${esc(C(a,k)||'—')}</span>`).join('')||'<span class="muted">Sem PAR-Q+ no cadastro.</span>';
  $('fTudo').innerHTML=cab.filter(k=>C(a,k)).map(k=>`<b>${esc(k)}</b><span>${esc(C(a,k))}</span>`).join('');
  const al=alertas(a);$('fAlertas').innerHTML=al.length?al.map(([t,x])=>`<span class="tag ${t}">${esc(x)}</span>`).join(''):'<span class="tag ok">Sem alertas no PAR-Q+ e na anamnese</span>';
  $('status').textContent='';$('stFim').textContent='';
  if(baseP){$('status').textContent='Buscando avaliação em andamento…';await baseP}
  const sub=C(a,'Submission ID'),and=historico.filter(h=>h.submission===sub&&h.status==='em andamento').slice(-1)[0];
  let r=null;try{r=JSON.parse(localStorage.getItem(chaveRasc(a))||'null')}catch(e){}
  if(r&&(!and||r._id===and.id)&&!historico.some(h=>h.id===r._id&&h.status==='concluída'))carregarAv({id:r._id||null,campos:r},'Rascunho recuperado deste aparelho.');
  else if(and)carregarAv(and,'Avaliação em andamento recuperada do Drive (salva em '+String(and.registrado||'').slice(0,16).replace('T',' ')+').');
  else carregarAv(null,'')}
// Carrega uma avaliação (do histórico, do rascunho) ou começa uma nova (h=null)
function carregarAv(h,msg){const a=atual,sub=C(a,'Submission ID');modoAnalise(false);
  document.querySelectorAll('#ficha [data-k]').forEach(el=>{if(el.type==='checkbox')el.checked=false;else el.value='';el.classList.remove('bad','warn')});
  $('dAval').value=new Date().toISOString().slice(0,10);$('perfil').value='1';
  $('cicloBox').classList.toggle('hide',!/^sim/i.test(C(a,'Você menstrua?')));
  $('stFim').textContent='';$('salvar').disabled=false;
  calcular(); // monta a grade de dobras da faixa do aluno antes de preencher
  if(h){preencher(h.campos||{});if(!$('perfil').value)$('perfil').value='1';idAv=h.id}else idAv=null;
  if(!idAv)idAv=sub+'-'+new Date().toISOString().slice(0,19);
  const salva=h&&historico.some(x=>x.id===h.id);
  document.querySelectorAll('#abas button').forEach(b=>{b.classList.remove('sujo','ok');const p=document.querySelector(`.aba[data-aba="${b.dataset.aba}"]`);
    if(salva&&[...p.querySelectorAll('[data-k]')].some(el=>el.value&&el.dataset.k!=='data'&&el.dataset.k!=='perfil'))b.classList.add('ok')});
  const fm=document.querySelector('[data-k="meta"]');if(!fm.value)fm.value=C(a,'Objetivo principal');
  const fr=document.querySelector('[data-k="reavaliacao"]');if(!fr.value){const d=new Date($('dAval').value+'T12:00');d.setDate(d.getDate()+84);fr.value=d.toISOString().slice(0,10)}
  irAba('ana');calcular();renderHistorico();
  const x=historico.find(y=>y.id===idAv);
  $('status').innerHTML=(x?`<b>Editando a avaliação Nº ${numAv(x)} de ${dBR(x.data)} (${x.status}).</b> Ao salvar, a mesma linha da planilha é atualizada. `:'<b>Nova avaliação.</b> ')+esc(msg||'')}
const dBR=d=>String(d||'').split('-').reverse().join('/');
function avsAluno(){return historico.filter(h=>h.submission===C(atual,'Submission ID')).sort((x,y)=>String(x.data).localeCompare(String(y.data))||String(x.id).localeCompare(String(y.id)))}
function numAv(h){return avsAluno().findIndex(x=>x.id===h.id)+1}
$('voltar').onclick=()=>{$('ficha').classList.add('hide');$('lista').classList.remove('hide');renderLista()};
document.addEventListener('input',e=>{if(!atual||!e.target.dataset||!e.target.dataset.k)return;
  localStorage.setItem(chaveRasc(atual),JSON.stringify(Object.assign(campos(),{_id:idAv})));calcular();
  const p=e.target.closest('.aba');if(p){const b=document.querySelector(`#abas button[data-aba="${p.dataset.aba}"]`);b.classList.remove('ok');b.classList.add('sujo')}});

// ---------- Abas: cada protocolo numa aba, com Salvar ----------
const ABAS=[...document.querySelectorAll('.aba')];
$('abas').innerHTML=ABAS.map(p=>`<button type="button" data-aba="${p.dataset.aba}">${p.dataset.nome}</button>`).join('');
function irAba(k){if(k==='fim'&&atual&&!document.querySelector('[data-k="recomendacoes"]').value.trim())sugerir();ABAS.forEach(p=>p.classList.toggle('on',p.dataset.aba===k));document.querySelectorAll('#abas button').forEach(b=>b.classList.toggle('on',b.dataset.aba===k));const bt=document.querySelector(`#abas button[data-aba="${k}"]`);if(bt)bt.scrollIntoView({inline:'nearest',block:'nearest'});
  const t=$('abas').getBoundingClientRect().top+window.scrollY-70;if(window.scrollY>t)window.scrollTo(0,t)}
document.querySelectorAll('#abas button').forEach(b=>b.onclick=()=>irAba(b.dataset.aba));
ABAS.forEach((p,i)=>{if(p.dataset.aba==='fim')return;const d=document.createElement('div');d.className='acoes';
  d.innerHTML=`<button type="button" class="sec" data-s="0">Salvar</button><button type="button" data-s="1" class="ir">Salvar e ir para ${ABAS[i+1].dataset.nome} →</button><span class="muted"></span>`;
  (p.classList.contains('card')?p:p.lastElementChild).appendChild(d);
  d.querySelectorAll('button').forEach(b=>b.onclick=()=>salvarAba(p,b.dataset.s==='1'?proxAba(i).dataset.aba:null,d.querySelector('span')))});
function proxAba(i){let j=i+1;while(ABAS[j+1]&&document.querySelector(`#abas button[data-aba="${ABAS[j].dataset.aba}"]`).classList.contains('hide'))j++;return ABAS[j]}
function rotulosProx(){ABAS.forEach((p,i)=>{const b=p.querySelector('.acoes button.ir');if(b)b.textContent=`Salvar e ir para ${proxAba(i).dataset.nome} →`})}
async function salvarAba(p,prox,st){st.textContent='Salvando…';
  try{const sit=await gravar('em andamento');const h=new Date().toTimeString().slice(0,5);st.textContent='Salvo no Drive às '+h+' ('+sit+').';
    document.querySelectorAll('#abas button.sujo').forEach(b=>{b.classList.remove('sujo');b.classList.add('ok')});
    document.querySelector(`#abas button[data-aba="${p.dataset.aba}"]`).classList.add('ok');if(prox)irAba(prox)}
  catch(e){st.textContent='Erro ao salvar: '+e.message+' (o rascunho continua guardado neste aparelho).'}}

// ---------- Cálculos ----------
function lmsVal(L,M,S,z){return L===0?M*Math.exp(S*z):M*Math.pow(1+L*S*z,1/L)}
function zLMS(y,L,M,S,ajusta){let z=L===0?Math.log(y/M)/S:(Math.pow(y/M,L)-1)/(L*S);
  if(ajusta&&z>3){const s3=lmsVal(L,M,S,3),d=s3-lmsVal(L,M,S,2);z=3+(y-s3)/d}
  if(ajusta&&z<-3){const s3=lmsVal(L,M,S,-3),d=lmsVal(L,M,S,-2)-s3;z=-3+(y-s3)/d}return z}
function classZ(z){if(z<-3)return'MAGREZA ACENTUADA';if(z<-2)return'MAGREZA';if(z<=1)return'EUTROFIA';if(z<=2)return'SOBREPESO';if(z<=3)return'OBESIDADE';return'OBESIDADE GRAVE'}
function classAdulto(i){if(i<18.5)return'BAIXO PESO';if(i<25)return'EUTROFIA';if(i<30)return'SOBREPESO';if(i<35)return'OBESIDADE I';if(i<40)return'OBESIDADE II';return'OBESIDADE III'}
function classIdoso(i){return i<22?'BAIXO PESO':i<=27?'EUTROFIA':'SOBREPESO'} // Lipschitz (1994)
function classPA(s,d){ // Diretriz Brasileira de Hipertensão 2025 (adultos)
  const c=[[180,110,'HA ESTÁGIO 3'],[160,100,'HA ESTÁGIO 2'],[140,90,'HA ESTÁGIO 1'],[120,80,'PRÉ-HIPERTENSÃO']];
  for(const [ps,pd,n] of c)if(s>=ps||d>=pd)return n;return'NORMAL'}

function marca(el,tipo){el.classList.remove('bad','warn');if(tipo)el.classList.add(tipo)}
function validaFaixas(){const p=[];document.querySelectorAll('#ficha input[data-min]').forEach(el=>{const v=num(el.value);
  if(v==null){marca(el);return}const ok=v>=+el.dataset.min&&v<=+el.dataset.max;marca(el,ok?null:'bad');
  if(!ok)p.push('Valor fora da faixa: '+(el.previousElementSibling?el.previousElementSibling.textContent:el.dataset.k)+' = '+el.value)});return p}

const SO_PRESENCIAL=['per','dob','pre','flex','vo2'];
function aplicarPerfil(){const online=$('perfil').value==='2';
  for(const k of SO_PRESENCIAL){const c=document.querySelector(`.aba[data-aba="${k}"]`),b=document.querySelector(`#abas button[data-aba="${k}"]`);
    c.classList.toggle('off',online||(k==='dob'&&c.dataset.obes==='1'));b.classList.toggle('hide',online);if(online&&c.classList.contains('on'))irAba('med')}
  rotulosProx();return online}
function calcular(){const a=atual;if(!a)return;const online=aplicarPerfil();const f0=campos(),P=[],A=[];
  const ref=f0.data?new Date(f0.data+'T12:00'):new Date();
  const nasc=parseData(C(a,'Data de nascimento')),id=idade(nasc,ref),sx=sexo(a),f=id?faixa(id.anos):null;
  const jovem=f==='CRIANÇA'||f==='ADOLESCENTE',menor=id&&id.anos<18,esp=especial(a);
  P.push(...validaFaixas());if(f0.anamnese_ok!=='Sim')P.push('Conferir a anamnese com o aluno');if(!f0.meta)P.push('Definir a meta principal');if(!nasc)P.push('Data de nascimento ausente no cadastro');if(!sx)P.push('Sexo ausente no cadastro');
  const p=num(f0.peso),h=num(f0.estatura);let imc=null,z=null,zE=null,estado=null,obes=false;
  let res=`<div class="kv"><b>Idade na avaliação</b><span>${id?id.anos+' anos e '+id.meses+' meses':'—'}</span><b>Faixa (OMS)</b><span>${f||'—'}</span>`;
  if(p&&h){imc=p/Math.pow(h/100,2);res+=`<b>IMC</b><span>${r1(imc)} kg/m²</span>`;
    if(jovem&&LMS&&sx){const mo=Math.min(228,Math.max(61,id.totalMeses));const [L,M,S]=LMS.imc_idade[sx][mo];z=zLMS(imc,L,M,S,true);estado=classZ(z);obes=z>2;
      const [L2,M2,S2]=LMS.estatura_idade[sx][mo];zE=zLMS(h,L2,M2,S2,false);
      res+=`<b>Escore-z IMC/idade</b><span>${r2(z)} → ${estado}</span><b>Escore-z estatura/idade</b><span>${r2(zE)}${zE<-2?' → BAIXA ESTATURA':''}</span>`}
    else if(f==='ADULTO'){estado=classAdulto(imc);obes=imc>=35;res+=`<b>Classificação (OMS)</b><span>${estado}</span>`}
    else if(f==='IDOSO'){estado=classIdoso(imc);res+=`<b>Classificação (Lipschitz)</b><span>${estado}</span>`}
    const ult=historico.filter(x=>x.submission===C(a,'Submission ID')).slice(-1)[0];
    if(ult&&ult.peso&&Math.abs(p-ult.peso)/ult.peso>0.15)A.push('Peso mudou mais de 15% desde a última avaliação: confira');
  }else P.push('Medir massa corporal e estatura');
  res+='</div>';
  if(/^sim/i.test(C(a,'Você menstrua?'))&&!f0.dia_ciclo)P.push('Anotar o dia do ciclo menstrual');
  res+=`<div class="rota">${[f||'—',(sx||'SEXO?').toUpperCase(),estado||'AGUARDANDO MEDIDAS'].join(' • ')}${esp?' • CONDIÇÃO ESPECIAL':''}</div>`;
  $('resultado').innerHTML=res;$('previa').innerHTML=(online?'<p class="tag">Avaliação online: massa corporal, estatura, anamnese, PA/FC e bioimpedância se houver, fotos, ficha postural e teste de até 10 RM. Perímetros e dobras só como observação.</p>':'')+previa(f,sx,id,obes,esp,a,online);
  calc={idade:id?`${id.anos}a${id.meses}m`:'',faixa:f||'',sexo:sx||'',imc,z_imc:z,z_estatura:zE,estado:estado||'',obesidade:obes,especial:esp,
    rota:[f,(sx||'').toUpperCase(),estado].filter(Boolean).join(' • ')+(esp?' • CONDIÇÃO ESPECIAL':'')};

  // PA e FC
  const pas=media([num(f0.pas1),num(f0.pas2)]),pad=media([num(f0.pad1),num(f0.pad2)]),fc=media([num(f0.fc1),num(f0.fc2)]);
  [['pas1','pad1'],['pas2','pad2']].forEach(([s,d])=>{const vs=num(f0[s]),vd=num(f0[d]);if(vs!=null&&vd!=null&&vd>=vs)P.push('PAD maior ou igual à PAS: confira a medida')});
  let o='';if(pas&&pad){o+=`Média: <b>${Math.round(pas)}/${Math.round(pad)} mmHg</b>`;
    if(menor)o+=' · <span class="tag warn">menor de 18: classificar pela tabela pediátrica (idade, sexo e estatura)</span>';
    else{const c=classPA(pas,pad);o+=` → <b>${c}</b>`;if(c.startsWith('HA'))A.push('PA na faixa de hipertensão: orientar avaliação médica')}}
  else P.push('Aferir PA (2 medidas)');
  if(fc)o+=` · FC média: <b>${Math.round(fc)} bpm</b>`;else P.push('Aferir FC de repouso');
  if(f0.pas1&&f0.pas2&&Math.abs(num(f0.pas1)-num(f0.pas2))>10)A.push('Diferença >10 mmHg entre as 2 medidas de PAS: fazer a 3ª');
  $('oPA').innerHTML=o;calc.pas=pas;calc.pad=pad;calc.fc=fc;calc.classPA=pas&&pad&&!menor?classPA(pas,pad):'';

  // Bioimpedância
  o='';const ba=num(f0.bia_altura);if(ba&&h&&Math.abs(ba-h)>1){P.push('Altura do aparelho difere da estatura medida: refazer a bioimpedância com a altura certa');o+='<span class="tag bad">Altura do aparelho ≠ estatura medida</span>'}
  if(f0.bia_condicoes==='Não')A.push('Bioimpedância feita fora das condições pré-teste: usar só como referência do dia');
  const bg=num(f0.bia_gordura);if(bg!=null)o+=`% de gordura (bioimpedância): <b>${r1(bg)}%</b> · comparar só com bioimpedância do mesmo aparelho, nunca com as dobras`;
  $('oBIA').innerHTML=o;

  // Perímetros
  o='';const per=k=>num(f0['per_'+k]);calc.assimPer={};let tb='';
  // Assimetria D/E = |D − E| / maior × 100. Até 5%: simétrico; 5–10%: atenção; acima de 10%: assimetria (conferir a medida e investigar).
  for(const [d,e,l,g] of [['bracoD','bracoE','Braço relaxado','MMSS'],['bracoCD','bracoCE','Braço contraído','MMSS'],['antebD','antebE','Antebraço','MMSS'],['coxaD','coxaE','Coxa','MMII'],['pantD','pantE','Panturrilha','MMII']]){
    const vd=per(d),ve=per(e);if(!vd||!ve)continue;const pc=Math.abs(vd-ve)/Math.max(vd,ve)*100,lado=vd>ve?'D':ve>vd?'E':'=';
    calc.assimPer[d.replace(/D$/,'')]={d:vd,e:ve,pc,lado};
    const cl=pc>10?'<span class="tag bad">assimetria</span>':pc>5?'<span class="tag warn">atenção</span>':'<span class="tag ok">simétrico</span>';
    tb+=`<tr><td>${g}</td><td>${l}</td><td>${r1(vd)}</td><td>${r1(ve)}</td><td>${r1(Math.abs(vd-ve))}</td><td>${r1(pc)}%</td><td>${lado==='='?'—':lado}</td><td>${cl}</td></tr>`;
    if(pc>10)A.push(`${l}: diferença D/E de ${r1(pc)}% (${r1(vd)} × ${r1(ve)} cm), maior à ${lado==='D'?'direita':'esquerda'}: confirme a medida e investigue`)}
  if(tb)o+=`<table class="t"><tr><th></th><th>Assimetria D/E</th><th>D (cm)</th><th>E (cm)</th><th>Dif. (cm)</th><th>%</th><th>Maior</th><th></th></tr>${tb}</table>
    <p class="muted">Até 5% simétrico · 5 a 10% atenção · acima de 10% assimetria. Membros superiores são cruzados com a preensão manual (aba Preensão); os inferiores, com os testes de força de MMII quando entrarem.</p>`;
  for(const s of ['D','E']){const cx=per('coxa'+s),pt=per('pant'+s);if(cx&&pt&&cx<=pt)P.push(`Coxa ${s} menor ou igual à panturrilha ${s}: medidas trocadas?`)}
  if(per('bracoC'+'D')&&per('bracoD')&&per('bracoCD')<per('bracoD'))A.push('Braço contraído D menor que relaxado: confira');
  const ci=per('cintura'),qu=per('quadril');
  if(ci&&h){calc.rce=ci/h;o+=`<br>Cintura/estatura: <b>${r2(calc.rce)}</b>${calc.rce>=0.5?' <span class="tag warn">≥ 0,5</span>':''}`}
  if(ci&&qu){calc.rcq=ci/qu;o+=` · Cintura/quadril: <b>${r2(calc.rcq)}</b>`}
  if(!ci)P.push('Medir a cintura');$('oPer').innerHTML=o;

  // Dobras
  const card=document.querySelector('[data-mod="dob"]');card.dataset.obes=obes?'1':'';card.classList.toggle('off',obes||online);
  let lista=jovem?DOB_JOVEM:DOB_ADULTO,info='';
  if(obes)info='Rota de obesidade: sem dobras. Use bioimpedância, perímetros e relações de cintura.';
  else if(jovem)info=id.anos>=8&&id.anos<=18?'Slaughter et al. (1988): tríceps + panturrilha medial, lado direito, 2 medidas em rodízio (3ª se diferirem mais de 2 mm).':'Fora da faixa de validação de Slaughter (8–18 anos): registrar as dobras sem calcular % de gordura.';
  else if(f==='ADULTO')info=`Jackson & Pollock 7 dobras, equação ${sx==='feminino'?'feminina (1980)':'masculina (1978)'}, Siri; lado direito, 2 medidas em rodízio (3ª se diferirem mais de 2 mm).`;
  else info='Idoso: registrar as 7 dobras; equação específica para idoso ainda em definição.';
  $('dobInfo').textContent=info;
  const chave=lista.map(x=>x[0]).join();if($('gDob').dataset.k!==chave){const vals=campos();
    $('gDob').innerHTML='<div class="dob"><span></span><label>1ª</label><label>2ª</label><label>3ª (se diferença > 2 mm)</label><label>Valor</label></div>'+lista.map(([k,l])=>`<div class="dob"><b>${l}</b>${[1,2,3].map(i=>`<input type="number" step="0.5" data-k="dob_${k}${i}" data-min="2" data-max="70">`).join('')}<span id="m_${k}"></span></div>`).join('');
    $('gDob').dataset.k=chave;preencher(vals)}
  let soma=0,completo=true;o='';
  if(!obes){for(const [k,l] of lista){const a1=num(f0['dob_'+k+'1']),a2=num(f0['dob_'+k+'2']),a3=num(f0['dob_'+k+'3']);
      const precisa3=a1!=null&&a2!=null&&Math.abs(a1-a2)>2;const el3=document.querySelector(`[data-k="dob_${k}3"]`);
      if(el3){el3.disabled=!precisa3;el3.placeholder=precisa3?'refazer':'';if(!precisa3&&el3.value){el3.value=''}}
      let m=null;if(a1!=null&&a2!=null){if(!precisa3)m=(a1+a2)/2;else if(a3!=null)m=[a1,a2,a3].sort((x,y)=>x-y)[1];else P.push(`Dobra ${l}: diferença maior que 2 mm, fazer a 3ª medida`)}
      $('m_'+k).textContent=m==null?'':r1(m);if(m==null)completo=false;else soma+=m}
    calc.dobras_soma=completo?soma:null;
    if(completo){if(jovem&&id.anos>=8&&id.anos<=18){calc.gordura=sx==='feminino'?0.610*soma+5.1:0.735*soma+1.0;calc.equacao='Slaughter (tríceps+panturrilha)'}
      else if(f==='ADULTO'&&sx){const D=sx==='masculino'?1.112-0.00043499*soma+0.00000055*soma*soma-0.00028826*id.anos:1.097-0.00046971*soma+0.00000056*soma*soma-0.00012828*id.anos;
        calc.densidade=D;calc.gordura=495/D-450;calc.equacao='Jackson & Pollock 7 + Siri'}
      else{calc.gordura=null;calc.equacao='registro sem equação'}
      o=`Soma: <b>${r1(soma)} mm</b>`+(calc.gordura!=null?` · % de gordura: <b>${r1(calc.gordura)}%</b> (${calc.equacao})`:'');
      if(calc.gordura!=null&&p)o+=fracionar(p,h,sx,f,f0)
    }else P.push('Completar as dobras cutâneas')}
  else{calc.gordura=null;calc.equacao='rota de obesidade';if(!f0.bia_gordura)P.push('Rota de obesidade: lançar a bioimpedância');if(!ci||!qu)P.push('Rota de obesidade: medir cintura e quadril')}
  $('oDob').innerHTML=o;

  // Preensão
  const pd=[1,2,3].map(i=>num(f0['preD'+i])).filter(x=>x!=null),pe=[1,2,3].map(i=>num(f0['preE'+i])).filter(x=>x!=null);o='';
  if(pd.length&&pe.length){calc.preD=Math.max(...pd);calc.preE=Math.max(...pe);calc.assim=Math.abs(calc.preD-calc.preE)/Math.max(calc.preD,calc.preE)*100;
    o=`Maior D: <b>${r1(calc.preD)}</b> · maior E: <b>${r1(calc.preE)} kgf</b> · assimetria: <b>${r1(calc.assim)}%</b>`;
    if(calc.assim>10)A.push('Preensão: assimetria maior que 10%');
    o+=cruzarPreensao(f0.dominante,per,A);if(pd.length<3||pe.length<3)P.push('Preensão: fazer as 3 tentativas por mão');if(!f0.dominante)P.push('Preensão: marcar a mão dominante')}
  else P.push('Fazer a preensão manual');
  $('oPre').innerHTML=o;

  // Flexibilidade e mobilidade
  o='';const neg2=v=>!v||/^negativo/i.test(v);const ach=[];
  for(const [k,l] of [['thomas','Thomas'],['ober','Ober'],['trend','Trendelenburg']]){const d=f0[k+'D'],e=f0[k+'E'];
    if(!d||!e){P.push(`Flexibilidade: teste de ${l} nos dois lados`);continue}
    if(!neg2(d)||!neg2(e))ach.push(`${l}: D ${d.toLowerCase()} · E ${e.toLowerCase()}`);if(d!==e)A.push(`${l}: resultado diferente entre D e E`)}
  const sd=num(f0.slrD),se=num(f0.slrE);
  if(sd!=null&&se!=null){const enc=[sd<80?'D':'',se<80?'E':''].filter(Boolean);o+=`Elevação da perna estendida: D ${sd}° · E ${se}°`+(enc.length?` → <b>posteriores encurtados (${enc.join(' e ')})</b>`:' → sem encurtamento');
    if(enc.length)ach.push('Posteriores encurtados '+enc.join('/'));if(Math.abs(sd-se)>=10)A.push(`Elevação da perna estendida: diferença de ${Math.abs(sd-se)}° entre D e E`)}
  else P.push('Flexibilidade: elevação da perna estendida nos dois lados');
  calc.flex=ach;o=(ach.length?'<b>Achados:</b> '+ach.map(esc).join(' · ')+'<br>':'<span class="tag ok">Sem achados nos testes positivos</span><br>')+o;$('oFlex').innerHTML=o;

  // Postura
  const REG=[['pes','Pés'],['joelhos','Joelhos'],['pelve','Quadril e pelve'],['lombar','Coluna lombar'],['toracica','Coluna torácica'],['ombros','Ombros e escápulas'],['cabeca','Cabeça e cervical']];
  calc.postura=REG.filter(([k])=>f0['post_'+k]&&f0['post_'+k+'_grau']!=='Alinhado').map(([k,l])=>`${l}: ${f0['post_'+k]}${f0['post_'+k+'_grau']?' ('+f0['post_'+k+'_grau'].toLowerCase()+')':''}`);
  const semGrau=REG.filter(([k])=>!f0['post_'+k+'_grau']).length;if(semGrau)P.push(`Postura: marcar o grau em ${semGrau} região(ões)`);
  if(f0.fotos!=='Sim')P.push('Postura: fazer as 5 fotos padrão');
  if(menor&&(!f0.adams||f0.adams==='Não aplicado'))P.push('Postura: teste de Adams (obrigatório em menores)');
  if(/^Positivo/.test(f0.adams||''))A.push('Adams positivo: suspeita de escoliose, encaminhar para avaliação médica');
  // Força: teste de até 10 RM, 1RM estimado por Brzycki (1993)
  const RM=[['supino','Supino'],['puxada','Puxada'],['desenv','Desenvolvimento de ombros'],['ext','Cadeira extensora'],['flex','Cadeira flexora'],['elev','Elevação pélvica'],['agach','Agachamento no Smith'],['pant','Panturrilha em pé']];
  const antF=(historico.filter(x=>x.submission===C(a,'Submission ID')&&x.id!==idAv&&x.status!=='em andamento').slice(-1)[0]||{}).calc||{};
  calc.forca=[];
  for(const [k,l] of RM){const kg=num(f0['rm_'+k+'_kg']),rp=num(f0['rm_'+k+'_rep']);const r=[];
    if(kg!=null&&rp!=null){if(rp>10){r.push('<span class="tag bad">mais de 10 repetições: aumentar a carga</span>');P.push(`Força ${l}: mais de 10 repetições`)}
      else{const rm=rp===1?kg:kg/(1.0278-0.0278*rp);r.push(`1RM estimado <b>${r1(rm)} kg</b>`);r.push('60/70/80/90%: '+[.6,.7,.8,.9].map(x=>r1(rm*x)).join(' / ')+' kg');
        const ant=(antF.forca||[]).find(x=>x.k===k);if(ant&&ant.rm)r.push(`${rm>=ant.rm?'+':''}${r1((rm-ant.rm)/ant.rm*100)}% vs anterior`);
        const ae=ant&&ant.eq,eq=f0['rm_'+k+'_eq'];if(ae&&eq&&ae.trim().toLowerCase()!==eq.trim().toLowerCase())A.push(`Força ${l}: equipamento/ajuste diferente do anterior (${ae})`);
        calc.forca.push({k,teste:l,kg,rep:rp,rm,eq:f0['rm_'+k+'_eq']||''})}}
    else if(kg!=null||rp!=null)P.push(`Força ${l}: anotar carga e repetições`);
    $('rm_'+k+'_r').innerHTML=r.join('<br>')}
  $('oForca').innerHTML=calc.forca.length?'<span class="muted">As cargas de 60–90% são pontos de partida; ajuste por RIR/PSE na sessão.</span>':'';

  // VO2 — em implantação
  const MET={4:2.7,5:3.2,6:4.2,7:5.4,8:7.1,9:8.6,10:10.1,11:10.9,12:12,13:12.9,14:13.8,15:14.6};o='';
  const fcs=[];for(let v=4;v<=15;v++){const x=num(f0['vo2_fc'+v]);if(x!=null)fcs.push([v,x])}
  const vv=fcs.length?fcs[fcs.length-1][0]:num(f0.vo2_vel);calc.vo2=null;calc.vo2_fcs=fcs;
  for(let i=1;i<fcs.length;i++)if(fcs[i][0]!==fcs[i-1][0]+1){P.push('VO2: estágio sem FC anotada entre '+fcs[i-1][0]+' e '+fcs[i][0]+' km/h');break}
  if(esp&&(vv||f0.vo2_fc))P.push('VO2: condição especial, só com liberação médica');
  if(id){const fcm=208-0.7*id.anos;calc.fcmax=fcm;o+=`FC máxima prevista (Tanaka): <b>${Math.round(fcm)} bpm</b>`}
  if(vv&&MET[Math.round(vv)]){calc.vo2=MET[Math.round(vv)]*3.5;o+=` · VO2 máx. estimado: <b>${r1(calc.vo2)} ml/kg/min</b> (${r1(MET[Math.round(vv)])} METs)`;
    o+='<table class="t"><tr><th>Zona</th><th>Velocidade (km/h)</th><th>Uso</th></tr>'+[[.5,.6,'Leve: base aeróbia, recuperação'],[.6,.7,'Moderada: condicionamento geral'],[.7,.8,'Vigorosa: melhora do VO2'],[.8,.9,'Intensa: limiar, intervalados'],[.9,1,'Máxima: HIIT, avançados']].map(([a1,b1,t])=>`<tr><td>${a1*100}–${b1*100}%</td><td>${r1(vv*a1)} a ${r1(vv*b1)}</td><td>${t}</td></tr>`).join('')+'</table>';
    const fcf=fcs.length?fcs[fcs.length-1][1]:null;
    if(fcs.length&&calc.fcmax)o+=`<p class="muted">FC por estágio (% da FC máx. prevista): ${fcs.map(([v,x])=>v+' km/h '+x+' ('+Math.round(x/calc.fcmax*100)+'%)').join(' · ')}</p>`;
    if(!f0.vo2_fc&&fcf)f0.vo2_fc=String(fcf);
    if(f0.vo2_fc&&calc.fcmax)o+=`<p class="muted">FC final = ${r1(num(f0.vo2_fc)/calc.fcmax*100)}% da FC máx. prevista${num(f0.vo2_fc)/calc.fcmax<0.85?' (abaixo de 85%: provável teste submáximo)':''}.</p>`}
  if(/^Sintoma/.test(f0.vo2_motivo||''))A.push('VO2 interrompido por sintoma: orientar avaliação médica');
  $('oVO2').innerHTML=o;

  $('oPost').innerHTML=calc.postura.length?'<b>Achados:</b> '+calc.postura.map(esc).join(' · '):(semGrau?'':'<span class="tag ok">Alinhado em todas as regiões</span>');
  if(online){const fora=/PA \(|FC de repouso|cintura|dobras|Dobra |Preensão|Flexibilidade|Rota de obesidade|VO2/i;for(let i=P.length-1;i>=0;i--)if(fora.test(P[i]))P.splice(i,1)}
  calc.perfil=online?'2 · avaliação online':'1 · avaliação presencial';calc.pendencias=P;calc.alertas=A;
  $('pendencias').innerHTML=(P.length?'<p><b>Pendências</b></p>'+P.map(x=>`<span class="tag warn">${esc(x)}</span>`).join(''):'<span class="tag ok">Sem pendências</span>')+
    (A.length?'<p><b>Alertas</b></p>'+A.map(x=>`<span class="tag bad">${esc(x)}</span>`).join(''):'');
}

// Cruza a preensão com a mão dominante (regra dos 10%, Petersen et al., 1989) e com a assimetria do antebraço e do braço.
function cruzarPreensao(dom,per,A){const fd=calc.preD,fe=calc.preE,forte=fd>fe?'D':fe>fd?'E':'=',L=[];
  const domL=dom==='Direita'?'D':dom==='Esquerda'?'E':null;
  if(domL){const fdom=domL==='D'?fd:fe,fnd=domL==='D'?fe:fd,dif=(fdom-fnd)/fnd*100;calc.difDom=dif;
    if(dif<0){L.push(`mão não dominante ${r1(-dif)}% mais forte`);if(-dif>10)A.push('Preensão: mão não dominante mais de 10% mais forte (dor, lesão ou técnica?)')}
    else if(dif<=10)L.push(`dominante ${r1(dif)}% mais forte: dentro do esperado (até ~10%)`);
    else{L.push(`dominante ${r1(dif)}% mais forte: acima do esperado (~10%)`);A.push('Preensão: dominante mais de 10% acima da outra mão')}}
  for(const [k,l] of [['anteb','antebraço'],['braco','braço']]){const pd=per(k+'D'),pe=per(k+'E');if(!pd||!pe||forte==='=')continue;
    const pc=Math.abs(pd-pe)/Math.max(pd,pe)*100,maior=pd>pe?'D':pe>pd?'E':'=';
    if(pc<=5&&calc.assim>10){L.push(`${l} simétrico (${r1(pc)}%), mas a força não: déficit funcional (dor, lesão, técnica) mais que de volume`);A.push(`Preensão assimétrica com ${l} simétrico: investigar causa funcional`)}
    else if(pc>5&&maior===forte)L.push(`${l} e força maiores no mesmo lado (${forte}): assimetria coerente de volume e força`);
    else if(pc>5&&maior!=='='&&maior!==forte){L.push(`${l} maior em ${maior}, mas a mão mais forte é a ${forte}: conferir as medidas e investigar`);A.push(`Assimetria do ${l} e da preensão em lados opostos`)}
    else L.push(`${l} simétrico (${r1(pc)}%) e preensão ${calc.assim>10?'assimétrica':'simétrica'}`);break}
  calc.cruzPre=L;return L.length?'<br><b>Cruzamento:</b> '+L.join(' · '):''}

// Fracionamento em 4 componentes (De Rose e Guimarães, 1980): gordura (dobras) + óssea (Von Döbeln mod. por Rocha, 1975)
// + residual (Würch, 1974: 24,1% H / 20,9% M) + muscular (o que sobra). Residual e óssea só em adultos e idosos.
function fracionar(p,h,sx,f,f0){const mg=p*calc.gordura/100,mlg=p-mg;Object.assign(calc,{mg,mlg,mr:null,mo:null,mm:null});
  const pc=x=>x==null?'':` <span class="muted">(${r1(x/p*100)}%)</span>`;
  let t=`<tr><td>Gordura</td><td><b>${r1(calc.gordura)}%</b></td><td>${r1(mg)} kg</td></tr><tr><td>Massa magra (livre de gordura)</td><td>${r1(100-calc.gordura)}%</td><td>${r1(mlg)} kg</td></tr>`;
  if((f==='ADULTO'||f==='IDOSO')&&sx){const mr=p*(sx==='masculino'?0.241:0.209);calc.mr=mr;
    const R=num(f0.diam_punho),F=num(f0.diam_femur);
    if(R&&F&&h){const mo=3.02*Math.pow((h/100)*(h/100)*(R/100)*(F/100)*400,0.712);calc.mo=mo;calc.mm=p-mg-mo-mr;
      t+=`<tr><td>Massa muscular</td><td>${r1(calc.mm/p*100)}%</td><td><b>${r1(calc.mm)} kg</b></td></tr><tr><td>Massa óssea</td><td>${r1(mo/p*100)}%</td><td>${r1(mo)} kg</td></tr>`}
    else t+=`<tr><td>Massa muscular + óssea</td><td>${r1((p-mg-mr)/p*100)}%</td><td>${r1(p-mg-mr)} kg <span class="muted">(meça os diâmetros para separar)</span></td></tr>`;
    t+=`<tr><td>Massa residual</td><td>${r1(mr/p*100)}%</td><td>${r1(mr)} kg</td></tr>`}
  else t+=`<tr><td colspan="3" class="muted">Muscular, óssea e residual: o fracionamento em 4 componentes é para adultos (constantes de Würch).</td></tr>`;
  return `<table class="t"><tr><th>Componente</th><th>%</th><th>kg</th></tr>${t}</table>`}

function previa(f,sx,id,obes,esp,a,online){if(!f)return'<p class="muted">Sem data de nascimento.</p>';
  const menor=id&&id.anos<18,jovem=f==='CRIANÇA'||f==='ADOLESCENTE',menstrua=/^sim/i.test(C(a,'Você menstrua?')),treina=/^sim/i.test(C(a,'Você treina hoje?'));
  const m=[];const add=(t,on=true,obs='')=>m.push(`<li class="${on?'':'off'}">${t}${obs?' <span class="muted">('+obs+')</span>':''}</li>`);
  add('Conferência da anamnese e do PAR-Q+'+(menor?' com o responsável':''));
  add('PA e FC de repouso (2 medidas, média)',true,online?'se for possível aferir':menor?'classificação pediátrica':'Diretriz Brasileira 2025');
  add('Bioimpedância (antes de esforço)'+(menstrua?' · anotar o dia do ciclo':''),true,online?'se houver, ex.: da nutricionista':'');
  add('Massa corporal e estatura',true,jovem?'IMC/idade e estatura/idade OMS 2007':'');
  add('Perímetros (D/E) + cintura/estatura e cintura/quadril',!online,online?'avaliação online: só como observação':'');
  if(jovem)add('Dobras · Slaughter (tríceps + panturrilha)',!obes&&!online,online?'avaliação online: só como observação':obes?'obesidade: sem dobras':'');
  else if(f==='ADULTO')add('Dobras · Jackson & Pollock 7, equação '+(sx||'do sexo'),!obes&&!online,online?'avaliação online: só como observação':obes?'IMC ≥ 35: sem dobras':'');
  else add('Dobras · equação para idoso',!online,online?'avaliação online: só como observação':'em definição');
  add('Fotos posturais · 5 padrão');
  add(online?'Ficha postural (pelas fotos e vídeos)':'Ficha postural + Thomas, Ober, Trendelenburg, posteriores'+(menor?' + Adams (sempre em menores)':''));
  add('Preensão manual (3 por mão)',!online,online?'só presencial':'');
  if(jovem)add('Força: sem 1RM · familiarização, PSE OMNI e RIR');
  else if(f==='IDOSO')add('Força: estimativa por repetições + testes funcionais e risco de queda');
  else add('Força: '+(treina?'teste de até 10 RM (8 exercícios, 1RM estimado por Brzycki)':'iniciante, sem 1RM · familiarização e PSE'),!esp,esp?'bloqueado até a liberação médica':'');
  add('VO2 em esteira/bicicleta com cinta cardíaca',!esp&&!online,online?'só presencial':esp?'bloqueado até a liberação médica':'só se o objetivo pedir');
  if(jovem)add('Maturação (menarca, estirão) e rotina (escola, telas)');
  if(menor)add('Termo do responsável');
  if(esp)add('<b>Liberação médica</b> antes dos testes de esforço e de força máxima');
  return '<ul class="mod">'+m.join('')+'</ul>'}

// ---------- Google Drive: pasta, planilha e histórico ----------
const COLS=['ID avaliação','Registrado em','Submission ID','Nome completo','Nascimento','Sexo','Data da avaliação','Idade','Faixa OMS','Rota','Peso (kg)','Estatura (cm)','IMC','Escore-z IMC/idade','Escore-z estatura/idade','Classificação',
 'PAS média','PAD média','Classificação PA','FC média','% gordura (dobras)','Equação','Soma dobras (mm)','% gordura (bioimpedância)','Cintura (cm)','Quadril (cm)','Cintura/estatura','Cintura/quadril',
 'Preensão D (kgf)','Preensão E (kgf)','Assimetria preensão (%)','Pendências','Alertas','Dados completos (JSON)','Versão do sistema','Situação'];
let BASE={pasta:null,planilha:null};
async function acharOuCriarPasta(nome,pai){
  const q=`name='${nome.replace(/'/g,"\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`+(pai?` and '${pai}' in parents`:'');
  const j=await api('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&fields=files(id,name)');
  if(j.files&&j.files.length)return j.files[0].id;
  const c=await api('https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:nome,mimeType:'application/vnd.google-apps.folder',parents:pai?[pai]:undefined})});
  return c.id}
async function base(){
  BASE.pasta=await acharOuCriarPasta(PASTA);
  const q=`name='${PASTA}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and '${BASE.pasta}' in parents`;
  const j=await api('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&fields=files(id)');
  if(j.files&&j.files.length)BASE.planilha=j.files[0].id;
  else{const s=await api('https://sheets.googleapis.com/v4/spreadsheets',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({properties:{title:PASTA},sheets:[{properties:{title:'Avaliações',gridProperties:{frozenRowCount:1}}}]})});
    BASE.planilha=s.spreadsheetId;
    await api(`https://www.googleapis.com/drive/v3/files/${BASE.planilha}?addParents=${BASE.pasta}&fields=id`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{}'});
    await api(`https://sheets.googleapis.com/v4/spreadsheets/${BASE.planilha}/values/Avaliações!A1:append?valueInputOption=RAW`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({values:[COLS]})})}
  const v=await api(`https://sheets.googleapis.com/v4/spreadsheets/${BASE.planilha}/values/Avaliações`);
  if(((v.values||[])[0]||[]).length<COLS.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${BASE.planilha}/values/${encodeURIComponent('Avaliações!A1')}?valueInputOption=RAW`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({values:[COLS]})});
  historico=(v.values||[]).slice(1).map(r=>{let d={};try{d=JSON.parse(r[33]||'{}')}catch(e){}return Object.assign(d,{submission:r[2],id:r[0],registrado:r[1],status:r[35]||'concluída'})});
  renderLista();if(atual)renderHistorico();
}
function renderHistorico(){const hs=avsAluno();
  if(!hs.length){$('historico').innerHTML='<span class="muted">Primeira avaliação deste aluno no sistema.</span>';return}
  const L=[['Nº','n'],['Data','data'],['Situação','status'],['Peso','peso'],['IMC','imc',r1],['z IMC','z_imc',r2],['% gord. dobras','gordura',r1],['% gord. BIA','bia_gordura'],['Cintura','per_cintura'],['PA','pa'],['Preensão D/E','pre']];
  const lin=(h,i)=>Object.assign({},h.campos||{},h.calc||{},{n:i+1,status:h.status,data:dBR(h.data),pa:h.calc&&h.calc.pas?Math.round(h.calc.pas)+'/'+Math.round(h.calc.pad):'',pre:h.calc&&h.calc.preD?r1(h.calc.preD)+'/'+r1(h.calc.preE):''});
  $('historico').innerHTML='<b>Avaliações deste aluno</b> <span class="muted">· clique em "Abrir" para continuar, conferir ou corrigir</span><table class="h"><tr>'+L.map(x=>`<th>${x[0]}</th>`).join('')+'<th></th></tr>'+
    hs.map((h,i)=>{const d=lin(h,i),cur=h.id===idAv;return`<tr class="${cur?'cur':''}">`+L.map(([_,k,fm])=>{const v=fm?fm(num(d[k])):d[k];return`<td>${esc(v===''||v==null?'—':v)}</td>`}).join('')+
      `<td>${cur?'<span class="tag ok">em edição</span>':`<button type="button" class="sec mini" data-abrir="${esc(h.id)}">Abrir</button>`}</td></tr>`}).join('')+'</table>'+
    (historico.some(h=>h.id===idAv)?'<button type="button" class="sec mini" id="novaAv" style="margin-top:8px">+ Nova avaliação</button>':'');
  $('historico').querySelectorAll('[data-abrir]').forEach(b=>b.onclick=()=>{const h=historico.find(x=>x.id===b.dataset.abrir);
    if(document.querySelector('#abas button.sujo')&&!confirm('Há alterações não salvas nesta avaliação. Abrir a outra mesmo assim?'))return;
    localStorage.removeItem(chaveRasc(atual));carregarAv(h,'')});
  const nv=$('novaAv');if(nv)nv.onclick=()=>{if(document.querySelector('#abas button.sujo')&&!confirm('Há alterações não salvas. Começar uma nova mesmo assim?'))return;localStorage.removeItem(chaveRasc(atual));carregarAv(null,'')};
  if(!$('analises').classList.contains('hide'))renderAnalises()}
// ---------- Meta e recomendações pré-preenchidas a partir dos dados (o professor valida) ----------
function sugerir(forcar){const a=atual;calcular();const f0=campos(),c=calc,obj=(f0.meta||C(a,'Objetivo principal')||'').toLowerCase(),R=[];
  const p=num(f0.peso),setv=(k,v,sempre)=>{const el=document.querySelector(`[data-k="${k}"]`);if(el&&(sempre||!el.value)){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}};
  // meta mensurável
  let meta='';const rmT=(c.forca||[]).length?' e +10% no 1RM estimado dos exercícios testados':'';
  if(/emagre|gordura|perd|defini/.test(obj))meta=c.gordura!=null&&p?`−2 a −3 pontos de % de gordura (de ${r1(c.gordura)}% para ~${r1(c.gordura-2.5)}%, ≈ −${r1(p*0.025)} kg de gordura) e −3 cm de cintura até a reavaliação`:`−3 cm de cintura e −2 a −3 kg até a reavaliação`;
  else if(/hipertrof|massa|ganh|músc/.test(obj))meta=`+1 a 2 kg de massa magra mantendo o % de gordura${rmT}`;
  else if(/força|perform|desemp|esport/.test(obj))meta=`+10 a 15% no 1RM estimado dos exercícios testados${c.vo2?' e +1 km/h na velocidade final do teste de VO2':''}`;
  else meta=`Frequência de 3 treinos/semana nas 12 semanas${rmT}${c.pas?', PA abaixo de 130/85 mmHg':''}`;
  setv('meta_num',meta,forcar);
  // encaminhamento
  const parq=alertas(a).some(x=>x[0]==='bad'),med=/^HA/.test(c.classPA||'')||(c.alertas||[]).some(x=>/médic/i.test(x))||parq;
  const fisio=/positivo/i.test(f0.adams||'')||(c.postura||[]).some(x=>/acentuad|grave|severo/i.test(x));
  setv('encaminhamento',med?'Médico':fisio?'Fisioterapeuta':/emagre|gordura|hipertrof|massa/.test(obj)?'Nutricionista':'Nenhum',forcar);
  // recomendações
  if(c.estado)R.push(`Composição corporal: IMC ${r1(c.imc)} kg/m² (${c.estado.toLowerCase()})${c.gordura!=null?`, ${r1(c.gordura)}% de gordura`:''}${f0.bia_gordura?`, BIA ${f0.bia_gordura}%`:''}.${/sobrepeso|obes/i.test(c.estado)?' Priorizar gasto energético semanal (treino resistido 3x + aeróbio) junto com a orientação nutricional.':''}`);
  if(c.classPA){if(/^HA/.test(c.classPA))R.push(`PA ${Math.round(c.pas)}/${Math.round(c.pad)} mmHg (${c.classPA.toLowerCase()}): treino só após avaliação médica; evitar Valsalva e isometria longa; aferir a PA antes das sessões.`);
    else if(c.classPA!=='NORMAL')R.push(`PA ${Math.round(c.pas)}/${Math.round(c.pad)} mmHg (${c.classPA.toLowerCase()}): incluir aeróbio regular e monitorar a PA a cada mês.`)}
  if(parq)R.push('PAR-Q+/anamnese com resposta positiva: confirmar a liberação médica antes de testes máximos e de cargas altas.');
  const as=(c.alertas||[]).filter(x=>/D\/E|assimetr|mais forte/i.test(x));
  if(as.length)R.push(`Assimetrias (${[...new Set(as.map(x=>x.split(':')[0]))].join(', ')}): incluir exercícios unilaterais, começando pelo lado mais fraco e igualando o volume entre os lados.`);
  const fl=(c.flex||[]).join(' ');const mob=[];
  if(/Thomas/.test(fl))mob.push('mobilidade e alongamento de flexores do quadril (iliopsoas/reto femoral)');
  if(/Ober/.test(fl))mob.push('liberação do TFL/trato iliotibial e fortalecimento de abdutores');
  if(/Trendelenburg/.test(fl))mob.push('fortalecimento de glúteo médio (abdução de quadril, ponte unilateral, passada lateral)');
  if(/Posteriores/.test(fl))mob.push('alongamento de posteriores de coxa e mobilidade de quadril com amplitude progressiva');
  if(mob.length)R.push('Mobilidade: '+mob.join('; ')+'. No aquecimento ou ao final, 2–3 séries por região.');
  if((c.postura||[]).length)R.push(`Postura (${c.postura.join('; ')}): exercícios corretivos para essas regiões e nova foto padrão na reavaliação.`);
  if(/positivo/i.test(f0.adams||''))R.push('Adams positivo: encaminhar para avaliação de escoliose antes de cargas axiais altas.');
  if((c.forca||[]).length)R.push('Cargas iniciais (70–80% do 1RM estimado, 8–12 repetições, RIR 2–3): '+c.forca.map(x=>`${x.teste} ${Math.round(x.rm*.7)}–${Math.round(x.rm*.8)} kg`).join('; ')+'.');
  else if(!/^sim/i.test(C(a,'Você treina hoje?')))R.push('Iniciante: 2 semanas de familiarização (técnica e PSE) antes de testar ou progredir cargas.');
  const vv=(c.vo2_fcs||[]).length?c.vo2_fcs[c.vo2_fcs.length-1][0]:num(f0.vo2_vel);
  if(c.vo2&&vv)R.push(`Aeróbio: VO2 máx. estimado ${r1(c.vo2)} ml/kg/min. Base de 150–300 min/semana em intensidade moderada (60–70% da velocidade máxima: ${r1(vv*.6)}–${r1(vv*.7)} km/h); intervalados a 80–90% (${r1(vv*.8)}–${r1(vv*.9)} km/h) 1–2x/semana.`);
  else R.push('Aeróbio: 150–300 min/semana em intensidade moderada (OMS 2020).');
  if((c.pendencias||[]).length)R.push('Completar na próxima avaliação: '+c.pendencias.join('; ')+'.');
  R.push(`Reavaliação em ${dBR(f0.reavaliacao)||'12 semanas'}.`);
  setv('recomendacoes',R.map(x=>'• '+x).join('\n'),forcar)}
$('btnSugestao').onclick=()=>sugerir(true);
// ---------- Análises: evolução de todos os instrumentos ----------
let MODO='';
function modo(m){if(MODO===m)m='';MODO=m;$('ficha').classList.toggle('modoAnalise',!!m);$('analises').classList.toggle('hide',m!=='analises');$('laudo').classList.toggle('hide',m!=='laudo');
  $('btnAnalises').textContent=m==='analises'?'← Voltar à avaliação':'Análises';$('btnLaudo').textContent=m==='laudo'?'← Voltar à avaliação':'Laudo';
  if(m==='analises')renderAnalises();if(m==='laudo')abrirLaudo()}
function modoAnalise(on){if(!on){MODO='x';modo('')}else modo('analises')}
$('btnAnalises').onclick=()=>modo('analises');$('btnLaudo').onclick=()=>modo('laudo');
// ---------- Laudo ao aluno ----------
const LO=[['ali','Alimentação',['Priorizar alimentos in natura e minimamente processados; reduzir ultraprocessados, açúcar e frituras','Incluir uma fonte de proteína em todas as refeições (carnes, ovos, leite e derivados, feijões)','Beber água ao longo do dia (referência prática: cerca de 35 ml por kg de peso)','Fazer as refeições com calma e em horários regulares','Reduzir o consumo de álcool','Buscar acompanhamento com nutricionista para o plano alimentar']],
  ['rot','Rotina de vida',['Reduzir o tempo sentado: levantar e se movimentar a cada 30–60 minutos','Caminhar mais no dia a dia (meta de passos combinada com o professor)','Deixar os horários de treino fixos na agenda da semana','Reservar momentos para lazer e controle do estresse','Tomar luz natural pela manhã']],
  ['son','Sono',['Dormir de 7 a 9 horas por noite (adolescentes: 8 a 10 horas)','Manter horários regulares para dormir e acordar, inclusive no fim de semana','Evitar telas (celular, TV) na última hora antes de dormir','Evitar café, chá preto e energéticos nas 6 horas antes de dormir','Deixar o quarto escuro, silencioso e com temperatura agradável']],
  ['mus','Musculação e atividade física',['Manter a constância: treinar todas as sessões previstas no protocolo','Registrar cargas e repetições no aplicativo MFIT','Progredir as cargas aos poucos, respeitando a percepção de esforço combinada','Enviar o feedback semanal e vídeos de técnica quando solicitado','Completar 150 a 300 minutos de atividade aeróbia moderada por semana','Respeitar a dor: avisar o professor se houver dor durante ou após o treino']],
  ['sau','Saúde e atendimento médico',['Procurar avaliação médica antes de aumentar a intensidade do treino','Fazer exames de rotina (check-up) uma vez por ano','Monitorar a pressão arterial e levar os registros ao médico','Procurar fisioterapeuta para avaliar a queixa identificada','Procurar nutricionista para o plano alimentar']]];
$('laudoCorpo').innerHTML=`<h3>1. Resumo do que foi feito</h3><textarea data-k="laudo_resumo" rows="6"></textarea>
<h3>2. O que identificamos</h3><textarea data-k="laudo_achados" rows="9"></textarea>
<h3>3. Orientações</h3><div class="logr">${LO.map(([g,t,it])=>`<div class="lg"><b>${t}</b>${it.map((x,i)=>`<label class="ck"><input type="checkbox" data-k="lo_${g}_${i}"> ${esc(x)}</label>`).join('')}<textarea data-k="lo_${g}_txt" rows="2" placeholder="Outras orientações de ${t.toLowerCase()}"></textarea></div>`).join('')}</div>
<h3>4. Mensagem final ao aluno</h3><textarea data-k="laudo_msg" rows="3"></textarea><input type="hidden" data-k="laudo_ini">`;
function abrirLaudo(){if(!document.querySelector('[data-k="laudo_ini"]').value)preencherLaudo(false);$('laudoSt').textContent=''}
function preencherLaudo(refazer){const a=atual;calcular();const f0=campos(),c=calc,set=(k,v)=>{const el=document.querySelector(`[data-k="${k}"]`);if(el.type==='checkbox')el.checked=!!v;else el.value=v};
  if(!f0.recomendacoes)sugerir(false);const f=campos();
  // 1. o que foi feito
  const feito=[];if(f.anamnese_ok)feito.push('conferência da anamnese e do PAR-Q+');if(num(f.peso))feito.push('massa corporal e estatura');if(c.pas)feito.push('pressão arterial e frequência cardíaca de repouso');
  if(f.bia_gordura)feito.push('bioimpedância');if(f.per_cintura)feito.push('perímetros corporais');if(c.gordura!=null)feito.push('dobras cutâneas ('+c.equacao+')');if(c.preD)feito.push('força de preensão manual');
  if((c.flex||[]).length||f.thomasD)feito.push('testes de flexibilidade e mobilidade');if(f.fotos||(c.postura||[]).length)feito.push('avaliação postural');if((c.forca||[]).length)feito.push('teste de força de até 10 repetições máximas');if(c.vo2)feito.push('teste de VO2 em esteira com cinta cardíaca');
  set('laudo_resumo',`Avaliação física ${f.perfil==='2'?'online, com dados enviados pelo aluno':'presencial'} realizada em ${dBR(f.data)}${c.idade?', aos '+c.idade.replace('a',' anos e ').replace('m',' meses'):''}. Objetivo principal: ${(f.meta||C(a,'Objetivo principal')||'—').toLowerCase()}.\nProtocolos aplicados: ${feito.join('; ')||'—'}.`);
  // 2. achados
  const ant=avsAluno().filter(h=>h.id!==idAv&&h.status==='concluída'&&String(h.data)<String(f.data)).slice(-1)[0],ac=ant&&ant.calc||{},af=ant&&ant.campos||{},dif=(x,y,u)=>x!=null&&y!=null?` (${x-y>=0?'+':''}${r1(x-y)}${u?' '+u:''} desde ${dBR(ant.data)})`:'';
  const A=[];if(c.imc)A.push(`IMC de ${r1(c.imc)} kg/m², classificado como ${String(c.estado).toLowerCase()}${dif(c.imc,ac.imc,'')}.`);
  if(c.gordura!=null)A.push(`Percentual de gordura de ${r1(c.gordura)}% pelas dobras${c.mlg?`, com ${r1(c.mlg)} kg de massa magra e ${r1(c.mg)} kg de massa gorda`:''}${dif(c.gordura,ac.gordura,'pontos')}.`);
  if(f.bia_gordura)A.push(`Bioimpedância: ${f.bia_gordura}% de gordura${f.bia_mme?`, ${f.bia_mme} kg de massa muscular esquelética`:''}.`);
  if(num(f.per_cintura))A.push(`Cintura de ${f.per_cintura} cm${c.rce?`; relação cintura/estatura de ${r2(c.rce)} (${c.rce<0.5?'dentro':'acima'} do valor de referência de 0,50)`:''}${dif(num(f.per_cintura),num(af.per_cintura),'cm')}.`);
  if(c.classPA)A.push(`Pressão arterial de ${Math.round(c.pas)}/${Math.round(c.pad)} mmHg (${c.classPA.toLowerCase()})${c.fc?` e frequência cardíaca de repouso de ${Math.round(c.fc)} bpm`:''}.`);
  const as=(c.alertas||[]).filter(x=>/D\/E|assimetr|mais forte/i.test(x));if(as.length)A.push(`Diferenças entre os lados direito e esquerdo: ${[...new Set(as.map(x=>x.split(':')[0]))].join(', ').toLowerCase()}.`);
  if((c.flex||[]).length)A.push(`Flexibilidade e mobilidade: ${c.flex.join('; ')}.`);
  if((c.postura||[]).length)A.push(`Postura: ${c.postura.join('; ')}.`);
  if((c.forca||[]).length)A.push(`Força (1RM estimado): ${c.forca.map(x=>x.teste+' '+Math.round(x.rm)+' kg').join('; ')}.`);
  if(c.vo2)A.push(`Capacidade aeróbia: VO2 máximo estimado de ${r1(c.vo2)} ml/kg/min.`);
  if(!A.length)A.push('—');set('laudo_achados',A.map(x=>'• '+x).join('\n'));
  // 3. orientações: marcações iniciais
  if(refazer!=='textos'){const enc=f.encaminhamento||'',ruim=/ruim|regular/i.test(f.fo_sono||''),emag=/emagre|gordura/i.test(f.meta||'');
    const on={ali:[0,1,2,...(emag?[4]:[]),...(enc==='Nutricionista'?[5]:[])],rot:[0,1,2],son:ruim?[0,1,2,3,4]:[0,1],mus:[0,1,2,3,4,5],sau:[...(enc==='Médico'?[0]:[]),1,...(/^HA|PRÉ/.test(c.classPA||'')?[2]:[]),...(enc==='Fisioterapeuta'?[3]:[]),...(enc==='Nutricionista'?[4]:[])]};
    for(const [g,,it] of LO)it.forEach((_,i)=>set(`lo_${g}_${i}`,on[g].includes(i)))}
  if(!f.laudo_msg||refazer)set('laudo_msg',`Parabéns por dar este passo! Os resultados de hoje são o nosso ponto de partida. Siga o protocolo e as orientações acima, e na reavaliação${f.reavaliacao?' em '+dBR(f.reavaliacao):''} vamos medir juntos a sua evolução.`);
  set('laudo_ini','1');document.querySelector('[data-k="laudo_ini"]').dispatchEvent(new Event('input',{bubbles:true}))}
$('laudoRefazer').onclick=()=>{if(confirm('Refazer o resumo e os achados com os dados atuais? As caixas marcadas são mantidas.'))preencherLaudo('textos')};
$('laudoSalvar').onclick=async()=>{$('laudoSt').textContent='Salvando…';try{const sit=await gravar('em andamento');$('laudoSt').textContent='Laudo salvo no Drive às '+new Date().toTimeString().slice(0,5)+' ('+sit+').'}catch(e){$('laudoSt').textContent='Erro ao salvar: '+e.message}};
$('laudoPdf').onclick=()=>{const w=window.open('','_blank');if(!w){alert('O navegador bloqueou a janela do laudo. Permita pop-ups para ethosc.com.br.');return}w.document.write(htmlLaudo());w.document.close();w.focus();setTimeout(()=>w.print(),600)};
function htmlLaudo(){const a=atual;calcular();const f=campos(),c=calc,nome=C(a,'Nome completo'),br=t=>esc(t).replace(/\n/g,'<br>');
  const ant=avsAluno().filter(h=>h.id!==idAv&&h.status==='concluída'&&String(h.data)<String(f.data)).slice(-1)[0],ac=ant&&ant.calc||{},af=ant&&ant.campos||{};
  const R=[],row=(m,v,ref,an)=>{if(v!==''&&v!=null)R.push(`<tr><td>${m}</td><td><b>${v}</b></td><td>${ref||''}</td>${ant?`<td>${an==null||an===''?'—':an}</td>`:''}</tr>`)};
  row('Massa corporal',f.peso&&f.peso+' kg','',af.peso&&af.peso+' kg');row('Estatura',f.estatura&&f.estatura+' cm','',af.estatura&&af.estatura+' cm');
  row('IMC',c.imc&&r1(c.imc)+' kg/m²',esc(String(c.estado||'').toLowerCase()),ac.imc&&r1(ac.imc));
  row('% de gordura (dobras)',c.gordura!=null&&r1(c.gordura)+'%',esc(c.equacao||''),ac.gordura!=null?r1(ac.gordura)+'%':'');
  row('Massa magra',c.mlg&&r1(c.mlg)+' kg','',ac.mlg&&r1(ac.mlg)+' kg');row('Massa gorda',c.mg&&r1(c.mg)+' kg','',ac.mg&&r1(ac.mg)+' kg');
  row('% de gordura (bioimpedância)',f.bia_gordura&&f.bia_gordura+'%','',af.bia_gordura&&af.bia_gordura+'%');row('Massa muscular esquelética (BIA)',f.bia_mme&&f.bia_mme+' kg','',af.bia_mme&&af.bia_mme+' kg');
  for(const [k,l] of [['torax','Tórax'],['cintura','Cintura'],['abdomen','Abdômen'],['quadril','Quadril'],['coxaD','Coxa D'],['coxaE','Coxa E'],['bracoD','Braço D'],['bracoE','Braço E']])row(l,f['per_'+k]&&f['per_'+k]+' cm','',af['per_'+k]&&af['per_'+k]+' cm');
  row('Cintura/estatura',c.rce&&r2(c.rce),'referência: abaixo de 0,50',ac.rce&&r2(ac.rce));
  row('Pressão arterial',c.pas&&Math.round(c.pas)+'/'+Math.round(c.pad)+' mmHg',esc(String(c.classPA||'').toLowerCase()),ac.pas&&Math.round(ac.pas)+'/'+Math.round(ac.pad));
  row('FC de repouso',c.fc&&Math.round(c.fc)+' bpm','',ac.fc&&Math.round(ac.fc));row('Preensão manual D/E',c.preD&&r1(c.preD)+' / '+r1(c.preE)+' kgf','',ac.preD&&r1(ac.preD)+' / '+r1(ac.preE));
  for(const x of c.forca||[]){const y=(ac.forca||[]).find(z=>z.k===x.k);row('1RM estimado · '+esc(x.teste),Math.round(x.rm)+' kg','',y&&Math.round(y.rm)+' kg')}
  row('VO2 máximo estimado',c.vo2&&r1(c.vo2)+' ml/kg/min','',ac.vo2&&r1(ac.vo2));
  const ori=LO.map(([g,t,it])=>{const l=it.filter((_,i)=>f[`lo_${g}_${i}`]==='1');if(f[`lo_${g}_txt`])l.push(...f[`lo_${g}_txt`].split('\n').filter(Boolean));return l.length?`<div class="og"><h4>${t}</h4><ul>${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}).join('');
  const rec=(f.recomendacoes||'').split('\n').filter(x=>!/^\W*Completar na próxima avaliação/.test(x)).join('\n').trim(); // pendências são internas
  const logo=location.origin+'/logo.png';
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Laudo ${esc(nome)} ${esc(f.data)}</title><style>
@page{size:A4;margin:16mm 15mm}body{font:10.5pt/1.45 "Open Sans",Arial,sans-serif;color:#1f2937;margin:0}
.cab{display:flex;align-items:center;gap:14px;border-bottom:3px solid #1d3a8a;padding-bottom:10px}.cab img{height:58px}.cab h1{font-size:15pt;margin:0;color:#0b1e4a;letter-spacing:.5px}.cab p{margin:2px 0 0;color:#475569}
.id{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px;background:#f1f5f9;border-radius:6px;padding:8px 12px;margin:12px 0}.id b{color:#0b1e4a}
h2{font-size:12pt;color:#1d3a8a;border-bottom:1px solid #cbd5e1;padding-bottom:3px;margin:16px 0 6px;break-after:avoid}h4{margin:6px 0 2px;color:#0b1e4a}
table{width:100%;border-collapse:collapse;font-size:9.5pt}th{background:#1d3a8a;color:#fff;text-align:left;padding:4px 6px}td{padding:3px 6px;border-bottom:1px solid #e2e8f0}tr{break-inside:avoid}
ul{margin:2px 0 4px 18px;padding:0}.og{break-inside:avoid}.cols{columns:2;column-gap:22px}.meta{background:#eef2ff;border-left:4px solid #1d3a8a;padding:6px 10px}
.ass{margin-top:34px;text-align:center}.ass .l{border-top:1px solid #334155;width:260px;margin:0 auto 3px}.rod{margin-top:16px;font-size:8.5pt;color:#64748b;border-top:1px solid #e2e8f0;padding-top:6px}
</style></head><body>
<div class="cab"><img src="${logo}" alt="ETHOS"><div><h1>ETHOS CONSULTORIA · LAUDO DE AVALIAÇÃO FÍSICA</h1><p>Treino guiado por avaliação e evidência</p></div></div>
<div class="id"><span><b>Aluno(a):</b> ${esc(nome)}</span><span><b>Data da avaliação:</b> ${dBR(f.data)}</span><span><b>Idade:</b> ${esc(String(c.idade||'').replace('a',' anos e ').replace('m',' meses'))}</span><span><b>Sexo:</b> ${esc(C(a,'Sexo'))}</span>
<span><b>Tipo:</b> ${f.perfil==='2'?'avaliação online':'avaliação presencial'}</span><span><b>Avaliador:</b> Klisma Sousa · CREF 002857-G/TO</span></div>
<h2>1. Resumo da avaliação</h2><p>${br(f.laudo_resumo)}</p>
${R.length?`<h2>2. Seus resultados</h2><table><tr><th>Medida</th><th>Hoje</th><th>Referência / classificação</th>${ant?`<th>Avaliação de ${dBR(ant.data)}</th>`:''}</tr>${R.join('')}</table>`:''}
<h2>3. O que identificamos</h2><p>${br(f.laudo_achados)}</p>
<h2>4. Sua meta</h2><div class="meta"><b>${esc(f.meta||'')}</b>${f.meta_num?'<br>Meta mensurável: '+esc(f.meta_num):''}${f.reavaliacao?'<br>Próxima reavaliação: '+dBR(f.reavaliacao):''}</div>
${rec?`<h2>5. Recomendações do treino</h2><p>${br(rec)}</p>`:''}
${ori?`<h2>${rec?6:5}. Orientações para o dia a dia</h2><div class="cols">${ori}</div>`:''}
${f.laudo_msg?`<p style="margin-top:14px"><i>${br(f.laudo_msg)}</i></p>`:''}
<div class="ass"><div class="l"></div>Klisma Sousa · Personal ETHOS<br>CREF 002857-G/TO</div>
<div class="rod">Este laudo resume uma avaliação física e não substitui consulta médica ou nutricional. Valores estimados por equações têm margem de erro e são usados para acompanhar a sua evolução, sempre com o mesmo protocolo. ETHOS Consultoria · ethosc.com.br · WhatsApp (63) 9951-3263</div>
</body></html>`}
function renderAnalises(){const hs=avsAluno();if(!hs.length){$('anaCorpo').innerHTML='<p class="muted">Este aluno ainda não tem avaliação salva.</p>';return}
  const c=k=>h=>{const v=(h.calc||{})[k];return v==null||v===''?null:+v},f=k=>h=>num((h.campos||{})[k]);
  const fo=k=>h=>{const x=((h.calc||{}).forca||[]).find(y=>y.k===k);return x?x.rm:null};
  const S=(n,fn)=>({n,v:hs.map(fn)}),L=(t,series,o)=>grafico(t,series,Object.assign({grande:true},o||{}));
  const media=(a,b)=>h=>{const x=f(a)(h),y=f(b)(h);return x!=null&&y!=null?(x+y)/2:x!=null?x:y};
  const PP=[['Tórax','torax'],['Cintura','cintura'],['Abdômen','abdomen'],['Quadril','quadril'],['Coxa D','coxaD'],['Coxa E','coxaE']];
  let html='';
  // destaques: composição corporal
  html+='<h3>Composição corporal</h3><div class="graf">'+[
    L('Peso (kg)',[S('Peso',f('peso'))]),L('IMC (kg/m²)',[S('IMC',c('imc'))]),
    L('% de gordura · dobras × bioimpedância',[S('Dobras',c('gordura')),S('BIA',f('bia_gordura'))]),
    L('Massa magra (kg) · dobras × bioimpedância',[S('Dobras',c('mlg')),S('BIA',f('bia_mlg'))]),
    L('Massa gorda (kg) · dobras × bioimpedância',[S('Dobras',c('mg')),S('BIA',f('bia_mg'))]),
    L('Massa muscular (kg) · De Rose × BIA (MME)',[S('De Rose',c('mm')),S('BIA',f('bia_mme'))])].filter(Boolean).join('')+'</div>';
  // perimetria
  html+='<h3>Perimetria (cm)</h3><div class="graf">'+[barras('Perímetros principais por avaliação',PP.map(x=>x[0]),hs.map((h,i)=>({n:'Nº '+(i+1)+' · '+dBR(h.data),v:PP.map(([_,k])=>f('per_'+k)(h))}))),
    L('Evolução: tronco',[S('Tórax',f('per_torax')),S('Cintura',f('per_cintura')),S('Abdômen',f('per_abdomen')),S('Quadril',f('per_quadril'))]),
    L('Evolução: coxa (quadríceps) D/E',[S('Coxa D',f('per_coxaD')),S('Coxa E',f('per_coxaE'))]),
    L('Cintura/estatura e cintura/quadril',[S('Cint./estatura',c('rce')),S('Cint./quadril',c('rcq'))])].filter(Boolean).join('')+'</div>';
  const G=[['Outros perímetros (cm)',[['Pescoço e ombro',[S('Pescoço',f('per_pescoco')),S('Ombro',f('per_ombro'))]],['Braço relaxado D/E',[S('D',f('per_bracoD')),S('E',f('per_bracoE'))]],['Braço contraído D/E',[S('D',f('per_bracoCD')),S('E',f('per_bracoCE'))]],['Antebraço D/E',[S('D',f('per_antebD')),S('E',f('per_antebE'))]],['Panturrilha D/E',[S('D',f('per_pantD')),S('E',f('per_pantE'))]]]],
    ['Dobras e bioimpedância',[['Soma de dobras (mm)',[S('Soma',c('dobras_soma'))]],['Água corporal (L)',[S('Água',f('bia_act'))]],['Ângulo de fase (°)',[S('AF',f('bia_af'))]],['Gordura visceral (nível)',[S('Visceral',f('bia_visceral'))]]]],
    ['Pressão arterial e FC',[['Pressão arterial (mmHg)',[S('Sistólica',c('pas')),S('Diastólica',c('pad'))]],['FC de repouso (bpm)',[S('FC',c('fc'))]]]],
    ['Preensão e flexibilidade',[['Preensão manual D/E (kgf)',[S('D',c('preD')),S('E',c('preE'))]],['Elevação da perna estendida D/E (°)',[S('D',f('slrD')),S('E',f('slrE'))]]]],
    ['Força · 1RM estimado (kg)',[['Membros superiores',[S('Supino',fo('supino')),S('Puxada',fo('puxada')),S('Desenv. ombros',fo('desenv'))]],['Membros inferiores',[S('Agachamento Smith',fo('agach')),S('Extensora',fo('ext')),S('Flexora',fo('flex')),S('Elev. pélvica',fo('elev')),S('Panturrilha',fo('pant'))]]]],
    ['Aptidão cardiorrespiratória',[['VO2 máx. estimado (ml/kg/min)',[S('VO2',c('vo2'))]],['Velocidade final (km/h)',[S('km/h',f('vo2_vel'))]]]]];
  for(const [g,ms] of G){const gs=ms.map(([t,ss])=>grafico(t,ss)).filter(Boolean);if(gs.length)html+=`<h3>${g}</h3><div class="graf">${gs.join('')}</div>`}
  $('anaCorpo').innerHTML=html+tabelaAnalise(hs)}
function tabelaAnalise(hs){if(!hs.length)return'';const fx=(h,k)=>{const x=(h.calc||{})[k];return x==null||x===''?'—':r1(+x)};
  const R=[['Data',h=>dBR(h.data)],['Situação',h=>h.status],['Tipo',h=>(h.campos||{}).perfil==='2'?'online':'presencial'],['Peso',h=>(h.campos||{}).peso||'—'],['IMC',h=>fx(h,'imc')],['% gordura dobras',h=>fx(h,'gordura')],['% gordura BIA',h=>(h.campos||{}).bia_gordura||'—'],
    ['PA',h=>h.calc&&h.calc.pas?Math.round(h.calc.pas)+'/'+Math.round(h.calc.pad):'—'],['FC repouso',h=>h.calc&&h.calc.fc?Math.round(h.calc.fc):'—'],['Preensão D/E',h=>h.calc&&h.calc.preD?r1(h.calc.preD)+'/'+r1(h.calc.preE):'—'],
    ['VO2 máx.',h=>fx(h,'vo2')],['Achados de postura',h=>((h.calc||{}).postura||[]).join('; ')||'—'],['Achados de flexibilidade',h=>((h.calc||{}).flex||[]).join('; ')||'—'],['Meta',h=>(h.campos||{}).meta_num||(h.campos||{}).meta||'—']];
  return '<h3>Tabela comparativa</h3><div style="overflow-x:auto"><table class="t"><tr><th></th>'+hs.map((h,i)=>`<th>Nº ${i+1}</th>`).join('')+'</tr>'+R.map(([l,fn])=>`<tr><td><b>${l}</b></td>${hs.map(h=>`<td>${esc(String(fn(h)))}</td>`).join('')}</tr>`).join('')+'</table></div>'}
const CORES=['#3b82f6','#f59e0b','#22c55e','#ec4899','#a855f7','#14b8a6','#ef4444','#eab308'];
// Gráfico de linhas: series = [{n:'nome',v:[valor por avaliação]}] (ou um vetor simples). Aparece com 1 ou mais medidas.
function grafico(t,series,o){o=o||{};if(!series.length)return'';if(!series[0].v)series=Array.isArray(series[0])?series.map((v,i)=>({n:i?'E':'D',v})):[{n:'',v:series}];
  const S=series.map((s,si)=>({n:s.n,cor:CORES[si%CORES.length],p:s.v.map((y,i)=>[i,y]).filter(p=>p[1]!=null&&!isNaN(p[1]))})).filter(s=>s.p.length);if(!S.length)return'';
  const n=series[0].v.length,W=o.grande?340:260,lg=S.length>1||S[0].n?S.length:0,H=(o.grande?170:130)+lg*14,pl=34,pr=14,pt=24,pb=22+lg*14;
  let ys=S.flatMap(s=>s.p.map(p=>p[1])),mn=Math.min(...ys),mx=Math.max(...ys);if(mx===mn){mn-=1;mx+=1}const pad=(mx-mn)*.12;mn-=pad;mx+=pad;
  const X=i=>n===1?(pl+W-pr)/2:pl+i*(W-pl-pr)/(n-1),Y=y=>pt+(1-(y-mn)/(mx-mn))*(H-pt-pb);
  let g=`<line x1="${pl}" x2="${W-pr}" y1="${H-pb}" y2="${H-pb}" class="ax"/>`;
  for(const y of [mn+pad,(mn+mx)/2,mx-pad])g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(y)}" y2="${Y(y)}" class="gr"/><text x="${pl-4}" y="${Y(y)+3}" class="gv" text-anchor="end">${r1(y)}</text>`;
  for(let i=0;i<n;i++)g+=`<text x="${X(i)}" y="${H-pb+13}" class="gv" text-anchor="middle">Nº ${i+1}</text>`;
  S.forEach((s,si)=>{if(s.p.length>1)g+=`<path d="${s.p.map((p,j)=>(j?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${s.cor}" stroke-width="2.5"/>`;
    g+=s.p.map(p=>`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.5" fill="${s.cor}"><title>${esc(s.n)} Nº ${p[0]+1}: ${r1(p[1])}</title></circle>`).join('');
    const u=s.p[s.p.length-1];const ini=u[0]===0;g+=`<text x="${X(u[0])+(ini?7:-2)}" y="${Y(u[1])-7}" class="gv" fill="${s.cor}" text-anchor="${ini?'start':'end'}">${r1(u[1])}</text>`;
    if(lg){const f=s.p[0],dl=u[1]-f[1],yy=H-pb+28+si*14;g+=`<rect x="${pl}" y="${yy-8}" width="9" height="9" fill="${s.cor}"/><text x="${pl+13}" y="${yy}" class="gv">${esc(s.n)}: ${s.p.length>1?r1(f[1])+' → '+r1(u[1])+' ('+(dl>=0?'+':'')+r1(dl)+')':r1(u[1])+' (1 medida)'}</text>`}});
  if(!lg){const f=S[0].p[0],u=S[0].p[S[0].p.length-1],dl=u[1]-f[1];t+=S[0].p.length>1?` · ${dl>=0?'+':''}${r1(dl)}`:' · 1 medida'}
  return `<figure><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><text x="8" y="15" class="gt">${esc(t)}</text>${g}</svg></figure>`}
// Barras agrupadas: categorias no eixo x, uma barra por avaliação
function barras(t,cats,grupos){grupos=grupos.filter(g=>g.v.some(x=>x!=null));if(!grupos.length)return'';
  const W=Math.max(340,cats.length*grupos.length*16+120),H=200+grupos.length*14,pl=34,pr=10,pt=24,pb=34+grupos.length*14,vs=grupos.flatMap(g=>g.v).filter(x=>x!=null),mx=Math.max(...vs)*1.1;
  const cw=(W-pl-pr)/cats.length,bw=Math.min(18,(cw-8)/grupos.length),Y=y=>pt+(1-y/mx)*(H-pt-pb);
  let g=`<line x1="${pl}" x2="${W-pr}" y1="${H-pb}" y2="${H-pb}" class="ax"/>`;
  for(const y of [mx/3,mx*2/3])g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(y)}" y2="${Y(y)}" class="gr"/><text x="${pl-4}" y="${Y(y)+3}" class="gv" text-anchor="end">${Math.round(y)}</text>`;
  cats.forEach((cn,ci)=>{const x0=pl+ci*cw+(cw-bw*grupos.length)/2;g+=`<text x="${pl+ci*cw+cw/2}" y="${H-pb+13}" class="gv" text-anchor="middle">${esc(cn)}</text>`;
    grupos.forEach((gr,gi)=>{const v=gr.v[ci];if(v==null)return;g+=`<rect x="${x0+gi*bw}" y="${Y(v)}" width="${bw-2}" height="${H-pb-Y(v)}" fill="${CORES[gi%CORES.length]}"><title>${esc(gr.n)} · ${esc(cn)}: ${r1(v)} cm</title></rect>`;
      if(grupos.length<=3)g+=`<text x="${x0+gi*bw+(bw-2)/2}" y="${Y(v)-3}" class="gv" text-anchor="middle" style="font-size:9px">${Math.round(v)}</text>`})});
  grupos.forEach((gr,gi)=>{const yy=H-pb+30+gi*14;g+=`<rect x="${pl}" y="${yy-8}" width="9" height="9" fill="${CORES[gi%CORES.length]}"/><text x="${pl+13}" y="${yy}" class="gv">${esc(gr.n)}</text>`});
  return `<figure class="largo"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><text x="8" y="15" class="gt">${esc(t)}</text>${g}</svg></figure>`}

// Grava (ou regrava) a linha desta avaliação na planilha. status: 'em andamento' ou 'concluída'.
async function gravar(status){const a=atual;calcular();const f0=campos();
  const ant=historico.find(h=>h.id===idAv);if(ant&&ant.status==='concluída')status='concluída'; // edição depois de concluir não reabre a avaliação
  if(!BASE.planilha)await base();
  const reg={campos:f0,calc,data:f0.data,peso:num(f0.peso)};
  const row=[idAv,new Date().toISOString(),C(a,'Submission ID'),C(a,'Nome completo'),C(a,'Data de nascimento'),C(a,'Sexo'),f0.data,calc.idade,calc.faixa,calc.rota,num(f0.peso),num(f0.estatura),
    rd(calc.imc),rd(calc.z_imc),rd(calc.z_estatura),calc.estado,rd(calc.pas,0),rd(calc.pad,0),calc.classPA,rd(calc.fc,0),rd(calc.gordura),calc.equacao||'',rd(calc.dobras_soma),num(f0.bia_gordura),
    num(f0.per_cintura),num(f0.per_quadril),rd(calc.rce),rd(calc.rcq),rd(calc.preD),rd(calc.preE),rd(calc.assim),calc.pendencias.join(' | '),calc.alertas.join(' | '),JSON.stringify(reg),VERSAO,status].map(x=>x==null?'':x);
  const col=await api(`https://sheets.googleapis.com/v4/spreadsheets/${BASE.planilha}/values/${encodeURIComponent('Avaliações!A:A')}`);
  const i=(col.values||[]).findIndex(r=>r[0]===idAv);
  if(i>0)await api(`https://sheets.googleapis.com/v4/spreadsheets/${BASE.planilha}/values/${encodeURIComponent(`Avaliações!A${i+1}:AJ${i+1}`)}?valueInputOption=RAW`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({values:[row]})});
  else await api(`https://sheets.googleapis.com/v4/spreadsheets/${BASE.planilha}/values/Avaliações!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({values:[row]})});
  historico=historico.filter(h=>h.id!==idAv);historico.push(Object.assign(JSON.parse(JSON.stringify(reg)),{submission:C(a,'Submission ID'),id:idAv,registrado:row[1],status}));
  if(status==='concluída')localStorage.removeItem(chaveRasc(a));else localStorage.setItem(chaveRasc(a),JSON.stringify(Object.assign(f0,{_id:idAv})));renderHistorico();return status}

const st=x=>{$('status').textContent=x;$('stFim').textContent=x};
async function salvar(){const a=atual;if(!a)return;calcular();const f0=campos();
  if(!num(f0.peso)||!num(f0.estatura)){alert('Meça peso e estatura antes de concluir.');return}
  const bloq=calc.pendencias.filter(x=>/fora da faixa|trocadas|PAD maior|Altura do aparelho/.test(x));
  if(bloq.length){alert('Corrija antes de concluir:\n- '+bloq.join('\n- '));return}
  if(calc.pendencias.length&&!confirm('Há pendências:\n- '+calc.pendencias.join('\n- ')+'\n\nConcluir mesmo assim?'))return;
  $('salvar').disabled=true;st('Concluindo…');
  try{await gravar('concluída');
    const pastaAluno=await acharOuCriarPasta(C(a,'Nome completo').toUpperCase(),BASE.pasta);
    await criarDoc(`${f0.data} - Prontuário - ${C(a,'Nome completo')}`,resumoProntuario(a,f0),pastaAluno);
    localStorage.removeItem(chaveRasc(a));renderHistorico();
    st('Avaliação concluída: linha na planilha e resumo para o prontuário na pasta do aluno, em "'+PASTA+'".');
  }catch(e){st('Erro ao concluir: '+e.message+' (o rascunho continua guardado).');$('salvar').disabled=false}}
$('salvar').onclick=salvar;
const rd=(x,n=2)=>x==null||isNaN(x)?'':Math.round(x*Math.pow(10,n))/Math.pow(10,n);

async function criarDoc(nome,html,pai){const meta={name:nome,mimeType:'application/vnd.google-apps.document',parents:[pai]};
  const b='ethos'+Date.now();const body=`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n${html}\r\n--${b}--`;
  return api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body})}

function resumoProntuario(a,f0){const c=calc,li=(l,v)=>v===''||v==null?'':`<li><b>${l}:</b> ${esc(v)}</li>`;
  const per=PER.map(([k,l])=>f0['per_'+k]?`${l} ${f0['per_'+k]}`:'').filter(Boolean).join('; ');
  const dob=Object.keys(f0).filter(k=>k.startsWith('dob_')&&f0[k]).map(k=>`${k.slice(4)} ${f0[k]}`).join('; ');
  return `<html><body><h1>ETHOS · Avaliação física · versão para o prontuário</h1>
<p><b>${esc(C(a,'Nome completo'))}</b> · avaliação de ${esc(f0.data)} · ${esc(c.idade)} · ${esc(C(a,'Sexo'))}</p>
<h2>Rota</h2><p>${esc(c.rota)} · ${esc(c.perfil||'')}</p>
<h2>Resultados</h2><ul>${li('Peso',f0.peso+' kg')}${li('Estatura',f0.estatura+' cm')}${li('IMC',r1(c.imc)+' kg/m² ('+c.estado+')')}
${c.z_imc!=null?li('Escore-z IMC/idade (OMS 2007)',r2(c.z_imc)):''}${c.z_estatura!=null?li('Escore-z estatura/idade (OMS 2007)',r2(c.z_estatura)):''}
${c.pas?li('PA média',Math.round(c.pas)+'/'+Math.round(c.pad)+' mmHg '+(c.classPA?'('+c.classPA+')':'(menor: classificar pela tabela pediátrica)')):''}${c.fc?li('FC de repouso',Math.round(c.fc)+' bpm'):''}
${c.gordura!=null?li('% de gordura (dobras)',r1(c.gordura)+'% · '+c.equacao):''}
${c.mg!=null?li('Massa gorda / massa magra',r1(c.mg)+' kg / '+r1(c.mlg)+' kg'):''}${c.mm!=null?li('Massa muscular / óssea / residual (De Rose)',r1(c.mm)+' / '+r1(c.mo)+' / '+r1(c.mr)+' kg'):c.mr!=null?li('Massa muscular + óssea / residual',r1(c.mlg-c.mr)+' / '+r1(c.mr)+' kg'):''}
${c.assimPer&&Object.keys(c.assimPer).length?li('Assimetria D/E dos perímetros',Object.entries(c.assimPer).map(([k,x])=>k+' '+r1(x.pc)+'% (maior '+x.lado+')').join('; ')):''}${f0.bia_gordura?li('% de gordura (bioimpedância)',f0.bia_gordura+'%'):''}
${f0.bia_af?li('Ângulo de fase',f0.bia_af+'°'):''}${c.rce?li('Cintura/estatura',r2(c.rce)):''}${c.rcq?li('Cintura/quadril',r2(c.rcq)):''}
${c.preD?li('Preensão manual (maior D/E)',r1(c.preD)+' / '+r1(c.preE)+' kgf · assimetria '+r1(c.assim)+'% · dominante '+(f0.dominante||'?')):''}${c.cruzPre&&c.cruzPre.length?li('Preensão × perimetria',c.cruzPre.join('; ')):''}
${li('Dia do ciclo',f0.dia_ciclo)}</ul>
<h2>Medidas brutas</h2><p><b>Perímetros (cm):</b> ${esc(per)}</p><p><b>Dobras (mm):</b> ${esc(dob)}</p>
${f0.bia_mme||f0.bia_mlg?`<p><b>Bioimpedância:</b> MLG ${esc(f0.bia_mlg)} kg; MME ${esc(f0.bia_mme)} kg; água ${esc(f0.bia_act)} L; visceral ${esc(f0.bia_visceral)}; condições pré-teste: ${esc(f0.bia_condicoes)}</p>`:''}
<h2>Alertas</h2><ul>${c.alertas.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Nenhum</li>'}</ul>
<h2>Pendências</h2><ul>${c.pendencias.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Nenhuma</li>'}</ul>
<h2>Cadastro (Tally)</h2><ul>${alertas(a).map(x=>`<li>${esc(x[1])}</li>`).join('')||'<li>Sem alertas no PAR-Q+ e na anamnese</li>'}
${li('Objetivo principal',C(a,'Objetivo principal'))}${li('Objetivo secundário',C(a,'Objetivo secundário'))}${li('Treina hoje',C(a,'Você treina hoje?'))}</ul>
<h2>Flexibilidade e mobilidade</h2><ul>${li('Thomas D/E',[f0.thomasD,f0.thomasE].filter(Boolean).join(' / '))}${li('Ober D/E',[f0.oberD,f0.oberE].filter(Boolean).join(' / '))}${li('Trendelenburg D/E',[f0.trendD,f0.trendE].filter(Boolean).join(' / '))}${li('Elevação da perna estendida D/E',f0.slrD||f0.slrE?(f0.slrD||'?')+'° / '+(f0.slrE||'?')+'°':'')}${li('Observações',f0.flex_obs)}</ul>
<h2>Postura</h2><ul>${li('Fotos padrão',f0.fotos)}${li('Adams',f0.adams)}${(c.postura||[]).map(x=>li('Achado',x)).join('')}${li('Observações',f0.post_obs)}</ul>
${(c.forca||[]).length?`<h2>Força (teste de até 10 RM, Brzycki)</h2><ul>${c.forca.map(x=>li(x.teste,x.kg+' kg × '+x.rep+' rep → 1RM estimado '+r1(x.rm)+' kg'+(x.eq?' ('+x.eq+')':''))).join('')}${li('Estado emocional / sono / alimentação',[f0.fo_emocional,f0.fo_sono,f0.fo_alim].filter(Boolean).join(' / '))}</ul>`:''}
${c.vo2?`<h2>VO2</h2><ul>${li('VO2 máx. estimado',r1(c.vo2)+' ml/kg/min (último estágio '+f0.vo2_vel+' km/h)')}${li('FC final',f0.vo2_fc)}${li('Interrupção',f0.vo2_motivo)}</ul>`:''}
<h2>Anamnese</h2><ul>${li('Conferida com o aluno',f0.anamnese_ok||'não')}${li('Complementos',f0.anamnese_obs)}</ul>
<h2>Meta e recomendações</h2><ul>${li('Meta principal',f0.meta)}${li('Meta mensurável',f0.meta_num)}${li('Reavaliação em',f0.reavaliacao)}${li('Encaminhamento',f0.encaminhamento)}${li('Recomendações',f0.recomendacoes)}</ul>
<h2>Observações do avaliador</h2><p>${esc(f0.obs)}</p>
<p><i>Gerado pelo Sistema de Avaliação ETHOS (${VERSAO}). Klisma Sousa Martins · CREF 002857-G/TO.</i></p></body></html>`}
