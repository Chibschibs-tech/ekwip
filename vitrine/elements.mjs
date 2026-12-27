import {href,label} from './navigation.mjs';
export const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({down:'<path d="m6 9 6 6 6-6"/>',next:'<path d="m9 6 6 6-6 6"/>',prev:'<path d="m15 6-6 6 6 6"/>',play:'<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4Z" stroke-width="1.4" fill="currentColor"/>',bag:'<path d="M5 8h14l1 13H4L5 8Z"/><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/>',reset:'<path d="M3 12a9 9 0 1 0 3-7L3 8m0-6v6h6"/>'})[name]}</svg>`;
export const tag=t=>`<div class="tag">${t}</div>`;
export const link=(id,t,cls='link')=>`<a class="${cls}" href="${href(id)}">${t}</a>`;
export const btn=(id,t,cls='primary')=>link(id,t,'btn '+cls);
// Logo Ekwip suivi du nom de l’offre, sur le modèle « Uber Eats ».
export const lockup=()=>`<span class="lockup"><img src="/images/logo-ekwip.webp" width="115" height="36" alt="Ekwip"><span>Location</span></span>`;
// La boutique est une autre partie du site : un bouton, en dernier dans le menu.
export const shopLink=(cls='')=>`<a class="btn shopLink ${cls}" href="/boutique">${icon('bag')}Boutique</a>`;
export const caseBtn=()=>btn('cas',icon('play',19)+'Voir des exemples','secondary');
// Chaque visuel existe en deux largeurs : <nom>petit.webp pour les cartes et les téléphones.
const WIDTHS={chevron:[900,1280],rento:[720,1536],process:[720,1024],demand:[720,1024],modules:[720,1024]};
export const sources=(id,sizes)=>{
 const [small,large]=WIDTHS[id]||[240,580];
 return `src="/vitrine/${id}.webp" srcset="/vitrine/${id}petit.webp ${small}w, /vitrine/${id}.webp ${large}w" sizes="${sizes}"`
};
export const image=(id,alt='',card=false)=>`<img draggable="false" ${sources(id,card?'90px':'(max-width:760px) 72vw, 46vw')} width="580" height="580" alt="${alt}" ${card?'loading="lazy"':'fetchpriority="high"'}>`;

export const rows=(list,linked=false)=>`<div class="rows">${list.map((a,i)=>{
 let [id,t,desc]=linked?a:['',...a];
 let content=`<span class="micro">0${i+1}</span><div><h3>${t}</h3><p>${desc}</p></div>${linked?icon('next',20):''}`;
 return linked?link(id,content,''):`<div class="row">${content}</div>`
}).join('')}</div>`;
export const details=list=>`<div class="blocks">${list.map(([t,p],i)=>`<div><div class="micro">0${i+1}</div><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>`;
export const banner=()=>`<section class="section ink"><div class="wrap between banner"><h2>Quel projet avez-vous en tête ?</h2>${btn('contact','Parler de mon projet','light')}</div></section>`;
export const crumbs=(title,parent='')=>`<div class="crumbs">${link('accueil','Accueil','')}${icon('next',13)}${parent?link(parent,label(parent),'')+icon('next',13):''}${title}</div>`;
export const lead=(id,kicker,h1,body,img='chevron',cta='',parent='')=>`<section class="hero inside"><div class="wrap">${crumbs(label(id),parent)}<div class="hero-grid"><div class="pitch">${tag(kicker)}<h1>${h1}</h1><p class="intro">${body}</p><div class="actions">${cta||btn('contact/'+id,'Parler de mon projet')+caseBtn()}</div></div><div class="art">${image(img)}</div></div></div></section>`;
