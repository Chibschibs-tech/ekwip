import { track } from '../lib/mesure';
import { currentOrigin } from '../lib/origine';
import { paths } from './navigation.mjs';

export function mount(root) {
const controller = new AbortController();
const { signal } = controller;
let io;
const listen = (el, event, fn) => el.addEventListener(event, fn, {signal});
const $ = q=>root.querySelector(q), nav=$('#nav'), hamb=$('#hamb');
const trigger=$('.drop-trigger'), submenu=$('#submenu');
function dropdown(open){trigger.setAttribute('aria-expanded',open);submenu.hidden=!open}
function menu(open){nav.classList.toggle('open',open);hamb.setAttribute('aria-expanded',open);if(!open)dropdown(false)}
trigger.onclick=()=>dropdown(submenu.hidden);
hamb.onclick=()=>menu(!nav.classList.contains('open'));
listen(document,'click',e=>{
 if(e.target.closest('a') || !e.target.closest('header'))menu(false);
 else if(!e.target.closest('.drop')) dropdown(false);
});
listen(document,'keydown',e=>{
 if(e.key==='Escape'){
  if(!submenu.hidden){dropdown(false);trigger.focus()}
  else if(nav.classList.contains('open')){menu(false);hamb.focus()}
 }
});
listen(document,'focusin',e=>{if(!e.target.closest('.drop'))dropdown(false)});

const page=root.dataset.page;
function legacy(){
 if(page!=='accueil')return;
 const [id,topic]=location.hash.slice(1).split('/');
 if(id==='accueil'){history.replaceState(null,'','/');window.scrollTo(0,0)}
 else if(Object.hasOwn(paths,id))location.replace(paths[id]+(topic?'?sujet='+encodeURIComponent(topic):''));
}
legacy();listen(window,'hashchange',legacy);
if($('#slides')){
 let idx=0;
 root.querySelectorAll('[data-dir]').forEach(button=>button.onclick=()=>{
  idx=(idx+Number(button.dataset.dir)+4)%4;
  $('#slides').replaceChildren($('#slide-'+idx).content.cloneNode(true));
  $('#count').textContent='0'+(idx+1);
  $('.meter i').style.setProperty('--v',(idx+1)*25+'%');
  for(let n of [$('.pitch'),$('.art img')])n.classList.add('is-changing')
 })
}
const calm=window.matchMedia('(prefers-reduced-motion:reduce)');
const hero=$('.hero');
if(hero&&matchMedia('(pointer:fine)').matches){
 hero.onpointermove=e=>{
  if(calm.matches)return;
  const bounds=hero.getBoundingClientRect();
  hero.style.setProperty('--x',((e.clientX/bounds.width)-.5)*10+'deg');
  hero.style.setProperty('--y',((e.clientY-bounds.top)/bounds.height-.5)*-8+'deg')
 };
 hero.onpointerleave=()=>{hero.style.setProperty('--x','0deg');hero.style.setProperty('--y','0deg')}
}
if(!calm.matches&&'IntersectionObserver' in window){
 io=new IntersectionObserver(items=>items.forEach(({target,isIntersecting})=>{
  if(isIntersecting){target.classList.add('arrive');io.unobserve(target)}
 }),{threshold:.1});
 root.querySelectorAll('.story .columns,.domains .visual,.blocks,.editorial .visual,.ledger').forEach(el=>io.observe(el))
}
root.querySelectorAll('.chooser').forEach(group=>{
 const buttons=group.querySelectorAll('button');
 buttons.forEach(button=>button.onclick=()=>{
  if(button.getAttribute('aria-pressed')==='true')return;
  buttons.forEach(b=>b.setAttribute('aria-pressed',button===b));
  group.querySelectorAll('article').forEach((el,i)=>{el.hidden=i!==Number(button.dataset.index);if(!el.hidden)el.classList.add('is-changing')})
 })
});
if($('#brief')){
 const form=$('#brief'),topic=$('#topic'),msg=$('#message');
 const params = new URLSearchParams(location.search);
 const raw = params.get('sujet') || params.get('subject');
 const q = ({devis:'achat',tech:'dev',automatisation:'ia',autre:'projet'})[raw] || raw;
 if(q&&[...topic.options].some(o=>o.value===q))topic.value=q;
 const update=()=>{msg.placeholder=['achat','rento'].includes(topic.value)?'Matériel, quantités, durée et villes à équiper…':'Vos outils actuels, les équipes concernées, le résultat souhaité…'};
 update();topic.onchange=update;
 const panel=$('#draft'), output=$('#output'), mail=$('#mail'), fields=form.querySelector('fieldset');
 const submit=form.querySelector('button[type=submit]');
 let token, recorded=false;
 form.oninput=()=>{panel.hidden=true;token=undefined};
 form.onsubmit=async e=>{
  e.preventDefault();
  if(fields.disabled||recorded)return;
  const data=Object.fromEntries(new FormData(form));
  token ||= window.crypto?.randomUUID?.();
  fields.disabled=true;submit.textContent='Envoi en cours…';panel.hidden=true;
  mail.hidden=false;mail.href='mailto:sales@ekwip.ma';
  try{
   const res=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,token,origine:currentOrigin()}),signal});
   const result=await res.json();
   if(!res.ok||!result.success||!result.id){
    output.textContent=result.error||'Impossible de confirmer l’enregistrement. Vérifiez vos informations.';
   }else{
    recorded=true;track({type:'demande',sujet:topic.value});
    fields.hidden=true;
    output.textContent='Merci. Votre demande est enregistrée sous la référence '+result.id+'. '+
     (result.mail==='accepted'?'Vous pouvez compléter votre demande en répondant à notre e-mail de confirmation.':
      'Confirmation par e-mail non garantie. Conservez cette référence pour le suivi.');
    mail.hidden=result.mail==='accepted';
    mail.href='mailto:sales@ekwip.ma?subject='+encodeURIComponent('Suivi de ma demande '+result.id);
   }
  }catch{
   if(signal.aborted)return;
   output.textContent='Impossible de confirmer l’enregistrement. Vérifiez votre connexion et réessayez.';
  }finally{
   if(!recorded){fields.disabled=false;submit.textContent='Envoyer ma demande'}
   if(!signal.aborted){panel.hidden=false;output.focus()}
  }
 }
}

if($('#kit')){
 const form=$('#kit'),inputs=[...form.querySelectorAll('input[type=number]')],status=$('#selection-status');
 const refresh=()=>{
  let total=0;
  for(const input of inputs){
   const n=Number(input.value);
   input.previousElementSibling.disabled=n<=0;
   input.nextElementSibling.disabled=n>=9999;
   total+=n;
  }
  const summary=!form.checkValidity()?'Vérifiez les quantités':total?total+' équipement'+(total===1?'':'s')+' sélectionné'+(total===1?'':'s'):'Aucun équipement sélectionné';
  $('#kit-total').textContent=summary;status.textContent=total?summary:'Plusieurs familles possibles';
 };
 form.oninput=refresh;
 form.onclick=e=>{
  const b=e.target.closest('[data-change]');if(!b)return;
  const input=b.parentElement.querySelector('input');
  input.value=Math.min(9999,Math.max(0,Math.round(+input.value)+Number(b.dataset.change)));refresh();
 };
 form.onsubmit=e=>{
  e.preventDefault();
  const q=new URLSearchParams({sujet:'rento'});
  inputs.forEach((el,i)=>{if(+el.value>0)q.set('q'+i,el.value)});
  if(q.size===1){status.textContent='Ajoutez au moins un appareil.';inputs[0].focus();return}
  location.href=paths.contact+'?'+q.toString()
 };
 refresh()
}
if($('#brief')&&$('#topic').value==='rento'){
 const q=new URLSearchParams(location.search);
 const named=q.getAll('materiel').slice(0,13).map(s=>s.replace(/\s+/g,' ').trim().slice(0,160)).filter(Boolean).map(s=>'- '+s);
 const selected=named.length?named:['Ordinateurs et stations de travail','Mobiles et tablettes','Écrans et périphériques','Impression','Encaissement SoftPOS'].map((s,i)=>{
  const n=Number(q.get('q'+i));return Number.isInteger(n)&&n>0&&n<=9999?s+' : '+n:''
 }).filter(Boolean);
 if(selected.length&&!$('#message').value)$('#message').value=(named.length?'Je souhaite une étude de location pour le matériel suivant :\n':'Je souhaite une étude de location pour le parc suivant :\n')+selected.join('\n')+'\n\nVille(s) de livraison : \nDurée souhaitée : '+(/^(6|12|24|36)$/.test(q.get('duree'))?q.get('duree')+' mois':'')+'\nServices à prévoir : ';
}
if($('#calc')){
 const form=$('#calc');
 const money=c=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(c/100)+' DH';
 function recalc(){
  if(!form.checkValidity()){
   for(const sel of ['#purchase','#monthly','#initial','#contribution','#delta','#sum'])$(sel).textContent='—';
   $('#meaning').textContent='Vérifiez les quantités et les montants saisis.';
   $('#buybar').style.width=$('#rentbar').style.width='0%';return
  }
  const {units,months,price,rent,upfront}=Object.fromEntries(new FormData(form));
  if($('#calc-cta'))$('#calc-cta').href=paths.contact+'?'+new URLSearchParams({sujet:'rento',q0:units,duree:months});
  const amount=v=>units*Math.round(v*100);
  const total=amount(price),fee=amount(rent),start=amount(upfront),first=start+fee;
  $('#purchase').textContent=money(total);$('#monthly').textContent=money(fee);
  $('#contribution').textContent=money(start);$('#initial').textContent=money(first);
  $('#term').textContent='Apport et '+months+' loyers';$('#sum').textContent=money(start+fee*months);
  $('#delta').textContent=money(Math.abs(total-first));
  $('#meaning').textContent=total===first?'d’écart au départ.':(first<total?'de moins':'de plus')+' à décaisser au départ en location.';
  $('#buybar').style.width=(100*total/Math.max(total,first,1))+'%';
  $('#rentbar').style.width=(100*first/Math.max(total,first,1))+'%'
 }
 form.onsubmit=e=>e.preventDefault();
 form.oninput=recalc;
 form.onreset=()=>requestAnimationFrame(recalc);
 recalc()
}
return () => {
 controller.abort();
 io?.disconnect();
};
}
