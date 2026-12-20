import {href,label} from './navigation.mjs';
export const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({down:'<path d="m6 9 6 6 6-6"/>',next:'<path d="m9 6 6 6-6 6"/>',prev:'<path d="m15 6-6 6 6 6"/>',play:'<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4Z" stroke-width="1.4" fill="currentColor"/>',reset:'<path d="M3 12a9 9 0 1 0 3-7L3 8m0-6v6h6"/>'})[name]}</svg>`;
export const tag=t=>`<div class="tag">${t}</div>`;
export const link=(id,t,cls='link')=>`<a class="${cls}" href="${href(id)}">${t}</a>`;
export const btn=(id,t,cls='primary')=>link(id,t,'btn '+cls);
export const caseBtn=()=>btn('cas',icon('play',19)+'Voir des exemples','secondary');
export const image=(id,alt='')=>`<img draggable="false" src="/vitrine/${id}.webp" width="580" height="580" alt="${alt}">`;

export const rows=(list,linked=false)=>`<div class="rows">${list.map((a,i)=>{
 let [id,t,desc]=linked?a:['',...a];
 let content=`<span class="micro">0${i+1}</span><div><h3>${t}</h3><p>${desc}</p></div>${linked?icon('next',20):''}`;
 return linked?link(id,content,''):`<div class="row">${content}</div>`
}).join('')}</div>`;
export const details=list=>`<div class="blocks">${list.map(([t,p],i)=>`<div><div class="micro">0${i+1}</div><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>`;
export const banner=()=>`<section class="section ink"><div class="wrap between banner"><h2>Quel projet avez-vous en tête ?</h2>${btn('contact','Parler de mon projet','light')}</div></section>`;
export const crumbs=(title,parent='')=>`<div class="crumbs">${link('accueil','Accueil','')}${icon('next',13)}${parent?link(parent,label(parent),'')+icon('next',13):''}${title}</div>`;
export const lead=(id,kicker,h1,body,img='chevron',cta='',parent='')=>`<section class="hero inside"><div class="wrap">${crumbs(label(id),parent)}<div class="hero-grid"><div class="pitch">${tag(kicker)}<h1>${h1}</h1><p class="intro">${body}</p><div class="actions">${cta||btn('contact/'+id,'Parler de mon projet')+caseBtn()}</div></div><div class="art">${image(img)}</div></div></div></section>`;
