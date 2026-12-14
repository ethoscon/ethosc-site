// ETHOS · Sistema de Avaliação
// Configuração pública (não são segredos): ID do cliente OAuth e ID da planilha do Tally RW5PWv.
const CLIENT_ID='785053273037-j0hkjcifpdgm880e6dnb0g6ri9jino0v.apps.googleusercontent.com';
const PLANILHA_TALLY='1R5EFPzptpsArjxQaZcHqi_YNafY7bj02vFpIC_6bv6A';
const ABA_TALLY='Página1';
const PASTA='ETHOS – Avaliações';
const SCOPES='https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file';
const VERSAO='2026-12-14b';

let token=null,linhas=[],cab=[],LMS=null,atual=null,calc={},historico=[];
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
  base().catch(e=>console.warn('base',e));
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
    const n=historico.filter(h=>h.submission===C(a,'Submission ID')).length;
    return `<div class="row" data-i="${linhas.indexOf(a)}"><span class="nm">${esc(C(a,'Nome completo'))}</span>
    <span class="tag">${f}${id?' · '+id.anos+' a':''}</span><span class="tag">${esc(C(a,'Sexo'))}</span>
    ${especial(a)?'<span class="tag bad">condição especial</span>':''}${n?`<span class="tag ok">${n} avaliação(ões)</span>`:'<span class="tag warn">aguardando avaliação</span>'}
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

function campos(){const o={};document.querySelectorAll('#ficha [data-k]').forEach(el=>{if(el.closest('.card.off'))return;o[el.dataset.k]=el.value});return o}
function preencher(o){document.querySelectorAll('#ficha [data-k]').forEach(el=>{if(el.dataset.k in o)el.value=o[el.dataset.k]})}
const chaveRasc=a=>'ethos-rascunho-'+C(a,'Submission ID');

function abrir(a){atual=a;$('lista').classList.add('hide');$('ficha').classList.remove('hide');window.scrollTo(0,0);
  $('fNome').textContent=C(a,'Nome completo');
  const cs=[['Nascimento','Data de nascimento'],['Sexo','Sexo'],['Menor de 18','Você tem menos de 18 anos?'],['Responsável','Nome completo do responsável'],
    ['Plano','Qual plano você quer contratar?'],['Avaliação','Como vai ser a sua avaliação?'],['Pacote','Avaliação física'],['Treina hoje','Você treina hoje?'],
    ['Objetivo principal','Objetivo principal'],['Objetivo secundário','Objetivo secundário'],['Menstrua','Você menstrua?'],['Última menstruação','Data da última menstruação']];
  $('fDados').innerHTML=cs.filter(([l,k])=>C(a,k)).map(([l,k])=>`<b>${l}</b><span>${esc(C(a,k))}</span>`).join('');
  const al=alertas(a);$('fAlertas').innerHTML=al.length?al.map(([t,x])=>`<span class="tag ${t}">${esc(x)}</span>`).join(''):'<span class="tag ok">Sem alertas no PAR-Q+ e na anamnese</span>';
  document.querySelectorAll('#ficha [data-k]').forEach(el=>{el.value='';el.classList.remove('bad','warn')});
  $('dAval').value=new Date().toISOString().slice(0,10);
  $('cicloBox').classList.toggle('hide',!/^sim/i.test(C(a,'Você menstrua?')));
  const r=localStorage.getItem(chaveRasc(a));if(r){try{preencher(JSON.parse(r));$('status').textContent='Rascunho recuperado deste aparelho.'}catch(e){}}else $('status').textContent='';
  renderHistorico();calcular()}
$('voltar').onclick=()=>{$('ficha').classList.add('hide');$('lista').classList.remove('hide');renderLista()};
document.addEventListener('input',e=>{if(!atual||!e.target.dataset||!e.target.dataset.k)return;
  localStorage.setItem(chaveRasc(atual),JSON.stringify(campos()));calcular()});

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

function calcular(){const a=atual;if(!a)return;const f0=campos(),P=[],A=[];
  const ref=f0.data?new Date(f0.data+'T12:00'):new Date();
  const nasc=parseData(C(a,'Data de nascimento')),id=idade(nasc,ref),sx=sexo(a),f=id?faixa(id.anos):null;
  const jovem=f==='CRIANÇA'||f==='ADOLESCENTE',menor=id&&id.anos<18,esp=especial(a);
  P.push(...validaFaixas());if(!nasc)P.push('Data de nascimento ausente no cadastro');if(!sx)P.push('Sexo ausente no cadastro');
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
  $('resultado').innerHTML=res;$('previa').innerHTML=previa(f,sx,id,obes,esp,a);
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
  o='';const per=k=>num(f0['per_'+k]);
  for(const [d,e,l] of [['bracoD','bracoE','Braço'],['bracoCD','bracoCE','Braço contraído'],['antebD','antebE','Antebraço'],['coxaD','coxaE','Coxa'],['pantD','pantE','Panturrilha']]){
    const vd=per(d),ve=per(e);if(vd&&ve&&Math.abs(vd-ve)/Math.max(vd,ve)>0.10){A.push(`${l}: diferença D/E maior que 10% (${vd} × ${ve}): confirme`);}}
  for(const s of ['D','E']){const cx=per('coxa'+s),pt=per('pant'+s);if(cx&&pt&&cx<=pt)P.push(`Coxa ${s} menor ou igual à panturrilha ${s}: medidas trocadas?`)}
  if(per('bracoC'+'D')&&per('bracoD')&&per('bracoCD')<per('bracoD'))A.push('Braço contraído D menor que relaxado: confira');
  const ci=per('cintura'),qu=per('quadril');
  if(ci&&h){calc.rce=ci/h;o+=`Cintura/estatura: <b>${r2(calc.rce)}</b>${calc.rce>=0.5?' <span class="tag warn">≥ 0,5</span>':''}`}
  if(ci&&qu){calc.rcq=ci/qu;o+=` · Cintura/quadril: <b>${r2(calc.rcq)}</b>`}
  if(!ci)P.push('Medir a cintura');$('oPer').innerHTML=o;

  // Dobras
  const card=document.querySelector('[data-mod="dob"]');card.classList.toggle('off',obes);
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
      if(calc.gordura!=null&&p){calc.mg=p*calc.gordura/100;calc.mlg=p-calc.mg;o+=` · massa gorda ${r1(calc.mg)} kg · massa livre de gordura ${r1(calc.mlg)} kg`}
    }else P.push('Completar as dobras cutâneas')}
  else{calc.gordura=null;calc.equacao='rota de obesidade';if(!f0.bia_gordura)P.push('Rota de obesidade: lançar a bioimpedância');if(!ci||!qu)P.push('Rota de obesidade: medir cintura e quadril')}
  $('oDob').innerHTML=o;

  // Preensão
  const pd=[1,2,3].map(i=>num(f0['preD'+i])).filter(x=>x!=null),pe=[1,2,3].map(i=>num(f0['preE'+i])).filter(x=>x!=null);o='';
  if(pd.length&&pe.length){calc.preD=Math.max(...pd);calc.preE=Math.max(...pe);calc.assim=Math.abs(calc.preD-calc.preE)/Math.max(calc.preD,calc.preE)*100;
    o=`Maior D: <b>${r1(calc.preD)}</b> · maior E: <b>${r1(calc.preE)} kgf</b> · assimetria: <b>${r1(calc.assim)}%</b>`;
    if(calc.assim>10)A.push('Preensão: assimetria maior que 10%');if(pd.length<3||pe.length<3)P.push('Preensão: fazer as 3 tentativas por mão');if(!f0.dominante)P.push('Preensão: marcar a mão dominante')}
  else P.push('Fazer a preensão manual');
  $('oPre').innerHTML=o;
  calc.pendencias=P;calc.alertas=A;
  $('pendencias').innerHTML=(P.length?'<p><b>Pendências</b></p>'+P.map(x=>`<span class="tag warn">${esc(x)}</span>`).join(''):'<span class="tag ok">Sem pendências</span>')+
    (A.length?'<p><b>Alertas</b></p>'+A.map(x=>`<span class="tag bad">${esc(x)}</span>`).join(''):'');
}

function previa(f,sx,id,obes,esp,a){if(!f)return'<p class="muted">Sem data de nascimento.</p>';
  const menor=id&&id.anos<18,jovem=f==='CRIANÇA'||f==='ADOLESCENTE',menstrua=/^sim/i.test(C(a,'Você menstrua?')),treina=/^sim/i.test(C(a,'Você treina hoje?'));
  const m=[];const add=(t,on=true,obs='')=>m.push(`<li class="${on?'':'off'}">${t}${obs?' <span class="muted">('+obs+')</span>':''}</li>`);
  add('Conferência da anamnese e do PAR-Q+'+(menor?' com o responsável':''));
  add('PA e FC de repouso (2 medidas, média)',true,menor?'classificação pediátrica':'Diretriz Brasileira 2025');
  add('Bioimpedância (antes de esforço)'+(menstrua?' · anotar o dia do ciclo':''));
  add('Massa corporal e estatura',true,jovem?'IMC/idade e estatura/idade OMS 2007':'');
  add('Perímetros (D/E) + cintura/estatura e cintura/quadril');
  if(jovem)add('Dobras · Slaughter (tríceps + panturrilha)',!obes,obes?'obesidade: sem dobras':'');
  else if(f==='ADULTO')add('Dobras · Jackson & Pollock 7, equação '+(sx||'do sexo'),!obes,obes?'IMC ≥ 35: sem dobras':'');
  else add('Dobras · equação para idoso',true,'em definição');
  add('Fotos posturais · 5 padrão');
  add('Ficha postural + Thomas, Ober, Trendelenburg, posteriores'+(menor?' + Adams (sempre em menores)':''));
  add('Preensão manual (3 por mão)');
  if(jovem)add('Força: sem 1RM · familiarização, PSE OMNI e RIR');
  else if(f==='IDOSO')add('Força: estimativa por repetições + testes funcionais e risco de queda');
  else add('Força: '+(treina?'1RM ou RM até 10 em 2–4 exercícios':'iniciante, sem 1RM · familiarização e PSE'),!esp,esp?'bloqueado até a liberação médica':'');
  add('VO2 em esteira/bicicleta com cinta cardíaca',!esp,esp?'bloqueado até a liberação médica':'só se o objetivo pedir');
  if(jovem)add('Maturação (menarca, estirão) e rotina (escola, telas)');
  if(menor)add('Termo do responsável');
  if(esp)add('<b>Liberação médica</b> antes dos testes de esforço e de força máxima');
  return '<ul class="mod">'+m.join('')+'</ul>'}

// ---------- Google Drive: pasta, planilha e histórico ----------
const COLS=['ID avaliação','Registrado em','Submission ID','Nome completo','Nascimento','Sexo','Data da avaliação','Idade','Faixa OMS','Rota','Peso (kg)','Estatura (cm)','IMC','Escore-z IMC/idade','Escore-z estatura/idade','Classificação',
 'PAS média','PAD média','Classificação PA','FC média','% gordura (dobras)','Equação','Soma dobras (mm)','% gordura (bioimpedância)','Cintura (cm)','Quadril (cm)','Cintura/estatura','Cintura/quadril',
 'Preensão D (kgf)','Preensão E (kgf)','Assimetria preensão (%)','Pendências','Alertas','Dados completos (JSON)','Versão do sistema'];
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
  historico=(v.values||[]).slice(1).map(r=>{try{const d=JSON.parse(r[33]||'{}');return Object.assign(d,{submission:r[2]})}catch(e){return{submission:r[2]}}});
  renderLista();if(atual)renderHistorico();
}
function renderHistorico(){const hs=historico.filter(h=>h.submission===C(atual,'Submission ID'));
  if(!hs.length){$('historico').innerHTML='<span class="muted">Primeira avaliação deste aluno no sistema.</span>';return}
  const L=[['Data','data'],['Peso','peso'],['Estatura','estatura'],['IMC','imc',r1],['z IMC','z_imc',r2],['% gord. dobras','gordura',r1],['% gord. BIA','bia_gordura'],['Cintura','per_cintura'],['PA','pa'],['Preensão D/E','pre']];
  const lin=h=>Object.assign({},h.campos||{},h.calc||{},{pa:h.calc&&h.calc.pas?Math.round(h.calc.pas)+'/'+Math.round(h.calc.pad):'',pre:h.calc&&h.calc.preD?r1(h.calc.preD)+'/'+r1(h.calc.preE):''});
  $('historico').innerHTML='<b>Avaliações anteriores</b><table class="h"><tr>'+L.map(x=>`<th>${x[0]}</th>`).join('')+'</tr>'+
    hs.map(h=>{const d=lin(h);return'<tr>'+L.map(([_,k,fm])=>`<td>${esc(fm?fm(num(d[k])):d[k]??'')}</td>`).join('')+'</tr>'}).join('')+'</table>'}

async function salvar(){const a=atual;if(!a)return;calcular();const f0=campos();
  if(!num(f0.peso)||!num(f0.estatura)){alert('Meça peso e estatura antes de salvar.');return}
  const bloq=calc.pendencias.filter(x=>/fora da faixa|trocadas|PAD maior|Altura do aparelho/.test(x));
  if(bloq.length){alert('Corrija antes de salvar:\n- '+bloq.join('\n- '));return}
  if(calc.pendencias.length&&!confirm('Há pendências:\n- '+calc.pendencias.join('\n- ')+'\n\nSalvar mesmo assim?'))return;
  $('salvar').disabled=true;$('status').textContent='Salvando…';
  try{if(!BASE.planilha)await base();
    const idAv=C(a,'Submission ID')+'-'+f0.data;const reg={campos:f0,calc,data:f0.data,peso:num(f0.peso)};
    const row=[idAv,new Date().toISOString(),C(a,'Submission ID'),C(a,'Nome completo'),C(a,'Data de nascimento'),C(a,'Sexo'),f0.data,calc.idade,calc.faixa,calc.rota,num(f0.peso),num(f0.estatura),
      rd(calc.imc),rd(calc.z_imc),rd(calc.z_estatura),calc.estado,rd(calc.pas,0),rd(calc.pad,0),calc.classPA,rd(calc.fc,0),rd(calc.gordura),calc.equacao||'',rd(calc.dobras_soma),num(f0.bia_gordura),
      num(f0.per_cintura),num(f0.per_quadril),rd(calc.rce),rd(calc.rcq),rd(calc.preD),rd(calc.preE),rd(calc.assim),calc.pendencias.join(' | '),calc.alertas.join(' | '),JSON.stringify(reg),VERSAO];
    await api(`https://sheets.googleapis.com/v4/spreadsheets/${BASE.planilha}/values/Avaliações!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({values:[row]})});
    const pastaAluno=await acharOuCriarPasta(C(a,'Nome completo').toUpperCase(),BASE.pasta);
    await criarDoc(`${f0.data} - Prontuário - ${C(a,'Nome completo')}`,resumoProntuario(a,f0),pastaAluno);
    localStorage.removeItem(chaveRasc(a));historico.push(Object.assign(reg,{submission:C(a,'Submission ID')}));renderHistorico();
    $('status').innerHTML='Salvo: linha na planilha e resumo para o prontuário na pasta do aluno, em "'+PASTA+'".';
  }catch(e){$('status').textContent='Erro ao salvar: '+e.message+' (o rascunho continua guardado).'}
  $('salvar').disabled=false}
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
<h2>Rota</h2><p>${esc(c.rota)}</p>
<h2>Resultados</h2><ul>${li('Peso',f0.peso+' kg')}${li('Estatura',f0.estatura+' cm')}${li('IMC',r1(c.imc)+' kg/m² ('+c.estado+')')}
${c.z_imc!=null?li('Escore-z IMC/idade (OMS 2007)',r2(c.z_imc)):''}${c.z_estatura!=null?li('Escore-z estatura/idade (OMS 2007)',r2(c.z_estatura)):''}
${c.pas?li('PA média',Math.round(c.pas)+'/'+Math.round(c.pad)+' mmHg '+(c.classPA?'('+c.classPA+')':'(menor: classificar pela tabela pediátrica)')):''}${c.fc?li('FC de repouso',Math.round(c.fc)+' bpm'):''}
${c.gordura!=null?li('% de gordura (dobras)',r1(c.gordura)+'% · '+c.equacao):''}${f0.bia_gordura?li('% de gordura (bioimpedância)',f0.bia_gordura+'%'):''}
${f0.bia_af?li('Ângulo de fase',f0.bia_af+'°'):''}${c.rce?li('Cintura/estatura',r2(c.rce)):''}${c.rcq?li('Cintura/quadril',r2(c.rcq)):''}
${c.preD?li('Preensão manual (maior D/E)',r1(c.preD)+' / '+r1(c.preE)+' kgf · assimetria '+r1(c.assim)+'% · dominante '+(f0.dominante||'?')):''}
${li('Dia do ciclo',f0.dia_ciclo)}</ul>
<h2>Medidas brutas</h2><p><b>Perímetros (cm):</b> ${esc(per)}</p><p><b>Dobras (mm):</b> ${esc(dob)}</p>
${f0.bia_mme||f0.bia_mlg?`<p><b>Bioimpedância:</b> MLG ${esc(f0.bia_mlg)} kg; MME ${esc(f0.bia_mme)} kg; água ${esc(f0.bia_act)} L; visceral ${esc(f0.bia_visceral)}; condições pré-teste: ${esc(f0.bia_condicoes)}</p>`:''}
<h2>Alertas</h2><ul>${c.alertas.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Nenhum</li>'}</ul>
<h2>Pendências</h2><ul>${c.pendencias.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Nenhuma</li>'}</ul>
<h2>Cadastro (Tally)</h2><ul>${alertas(a).map(x=>`<li>${esc(x[1])}</li>`).join('')||'<li>Sem alertas no PAR-Q+ e na anamnese</li>'}
${li('Objetivo principal',C(a,'Objetivo principal'))}${li('Objetivo secundário',C(a,'Objetivo secundário'))}${li('Treina hoje',C(a,'Você treina hoje?'))}</ul>
<h2>Observações do avaliador</h2><p>${esc(f0.obs)}</p>
<p><i>Gerado pelo Sistema de Avaliação ETHOS (${VERSAO}). Klisma Sousa Martins · CREF 002857-G/TO.</i></p></body></html>`}
