import {label,areas,special,rentalName} from './navigation.mjs';
import {tag,link,image,sources,btn,icon,shopLink,caseBtn,rows,details,banner,crumbs,lead} from './elements.mjs';
import {pages} from './services.mjs';
import {contact} from './contacts.mjs';
const topics=[
 ['conseil','Conseil & transformation','De la feuille de route au changement sur le terrain.','compass'],
 ['dev','Solutions sur mesure','Logiciels de gestion et applications métier.','cube'],
 ['marketing','Ingénierie marketing','Du choix des produits au pilotage des ventes.','growth']
];
const visuals=['process','demand','modules','chevron','rento'];
const descriptions=['Trois couches reliées par un processus en trois étapes','Cible en verre et barres de ventes','Modules d’une application métier','Chevron Ekwip en verre et en métal','Ordinateur portable, imprimante et smartphone pour le paiement sans contact'];
const visual=(n,priority=false)=>`<figure class="visual pic${n}"><img ${sources(visuals[n],'(max-width:760px) 60vw, 48vw')} alt="${descriptions[n]}" width="${n===4?1536:1024}" height="${n===4?1024:n===3?1024:768}" ${priority?'fetchpriority="high"':'loading="lazy"'}></figure>`;
const cards=(items,level='h3')=>`<div class="wrap featured">${items.map(([id,t,desc,img])=>link(id,image(img,'',true)+`<div><${level}>${t}</${level}><p>${desc}</p></div>`,'special')).join('')}</div>`;
const slides=[
 ['Conseil et ingénierie digitale','Votre transformation<br>digitale, <span>du conseil<br>au déploiement.</span>','Ekwip vous accompagne dans vos choix technologiques, développe vos outils de gestion et construit vos systèmes de vente digitale.','chevron','expertises','Nos expertises'],
 ['Conseil & transformation','Quels projets<br><span>lancer en premier ?</span>','Nous observons le travail de vos équipes, évaluons les solutions possibles et pilotons le changement jusqu’à la prise en main.','compass','conseil','Notre approche'],
 ['Développement sur mesure','Des outils adaptés<br><span>à vos métiers.</span>','Du portail client au logiciel de gestion, nous développons les fonctions qui vous manquent et les relions aux outils déjà en place.','cube','dev','Le sur-mesure'],
 ['Ingénierie du marketing digital','Du produit<br><span>à la vente.</span>','Nous relions votre catalogue, vos campagnes et les commandes livrées pour savoir où investir votre prochain budget.','growth','marketing','Notre démarche']
];
const slide=i=>{
 const [k,title,p,img,id,cta]=slides[i];
 return `<div class="pitch">${tag(k)}<h1>${title}</h1><p class="intro">${p}</p><div class="actions">${btn(id,cta)}${caseBtn()}</div></div><div class="art"><i class="cross c1"></i><i class="cross c2"></i>${image(img)}</div>`
};
const hero=()=>`<section class="hero" aria-label="Découvrir Ekwip"><div class="wrap stage"><div id="slides" class="hero-grid" aria-live="polite">${slide(0)}</div>
${slides.map((_,i)=>`<template id="slide-${i}">${slide(i)}</template>`).join('')}
<div class="scene"><div class="meter"><span id="count">01</span><i style="--v:25%"></i>04</div><div class="switch"><button class="round" aria-label="Précédent" data-dir="-1">${icon('prev')}</button><button class="round" aria-label="Suivant" data-dir="1">${icon('next')}</button></div></div></div></section>`;
const story=(n,k,title,body,cta,url,style='')=>`<section class="section story ${style}"><div class="wrap columns case">${visual(n)}<div>${tag(k)}<h2>${title}</h2><p>${body}</p><div class="actions">${btn(url,cta,style.includes('ink')?'light':'primary')}</div></div></div></section>`;
const domains=(compact=false)=>`<section id="services" class="section wrap split domains ${compact?'first':''}"><div>${tag('Nos expertises')}<h2>${compact?'De l’organisation aux outils.':'Quel chantier souhaitez-vous ouvrir ?'}</h2><p>${compact?'Nous commençons par observer comment vos équipes achètent, vendent, livrent et assurent le suivi. Puis nous décidons avec vous ce qu’il faut simplifier, connecter ou développer.':'Vous pouvez nous confier une mission de conseil ciblée, la mise en œuvre d’un outil ou le pilotage d’une transformation complète.'}</p>${visual(0)}</div>${rows(areas,true)}</section>`;
const marketingStory=()=>story(1,'Ingénierie du marketing digital','Avant d’acheter des clics, on étudie ce que vous vendez.','Qui achète ce produit ? Qu’est-ce qui fait hésiter le client ? Quelle marge reste-t-il après livraison ? Ces réponses guident le choix des canaux, les annonces, les pages de vente et les relances.','Découvrir notre approche','marketing','ink reverse');
const rentoStory=()=>story(4,rentalName,'Équiper vos équipes, préserver votre trésorerie.','Louez les appareils de vos équipes, de l’ordinateur au téléphone d’encaissement. Comparez le coût de départ, prévoyez les loyers et organisez la maintenance et le renouvellement avec Ekwip.','Découvrir la location','rento','soft');
const families=[
 ['ordinateurs-portables','Ordinateurs portables','<rect x="5" y="5" width="22" height="15" rx="2"/><path d="M1 25h30"/>'],
 ['ordinateurs-de-bureau','Ordinateurs de bureau','<rect x="2" y="3" width="28" height="18" rx="2"/><path d="M16 21v6M10 28h12"/>'],
 ['imprimantes','Imprimantes','<path d="M8 10V3h16v7M8 23H3V10h26v13h-5M8 17h16v12H8zM12 21h8M12 25h6"/>'],
 ['reseau','Réseau','<rect x="12" y="3" width="8" height="7" rx="1"/><rect x="2" y="22" width="8" height="7" rx="1"/><rect x="22" y="22" width="8" height="7" rx="1"/><path d="M16 10v6M6 22v-6h20v6"/>']
];
const shop=()=>`<section class="section wrap columns shop" id="boutique"><div>${tag('Boutique Ekwip')}<h2>Le matériel de vos équipes, en ligne.</h2><p>Consultez les prix HT et TTC, commandez en ligne ou demandez un devis pour l’ensemble. Quand un modèle peut aussi se louer, l’option de location est indiquée sur sa fiche.</p><div class="actions"><a class="btn primary" href="/boutique">Entrer dans la boutique</a></div></div>
<div class="doors">${families.map(([slug,name,d])=>`<a href="/boutique/${slug}"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${d}</svg><b>${name}</b>${icon('next',18)}</a>`).join('')}</div></section>`;
const home=()=>hero()+cards(topics,'h2')+domains(true)+marketingStory()+
 story(2,'Cas d’usage','Comment traiter une demande de devis dès sa réception ?','Un e-mail arrive avec un cahier des charges. Le système extrait les informations utiles, repère les pièces manquantes et prépare un dossier à valider dans le CRM.','Explorer les cas d’usage','cas')+shop()+rentoStory()+banner();
const editorial=(id,kicker,title,text,n,ctas,parent='')=>`<section class="editorial soft"><div class="wrap">${crumbs(label(id),parent)}<div class="columns case"><div>${kicker.startsWith('<')?kicker:tag(kicker)}<h1>${title}</h1><p class="intro">${text}</p><div class="actions">${ctas}</div></div>${visual(n,true)}</div></div></section>`;
const faq=(title,items)=>`<section class="section wrap split"><div>${tag('Questions fréquentes')}<h2>${title}</h2></div><div class="faq">${items.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>`;
const related=ids=>`<div class="note"><h3>À explorer aussi</h3>${ids.map(k=>`<div>${link(k,label(k))}</div>`).join('')}</div>`;
const service=id=>{
 const [title,body,steps,example,context,links]=pages[id];
 const spec=special.find(a=>a[0]===id);
 const pic=({conseil:0,dev:2,commerce:1})[id];
 const first=pic!==undefined?editorial(id,label(id),title,body,pic,btn('contact/'+id,'Parler de mon projet')+caseBtn(),'expertises'):lead(id,label(id),title,body,spec?.[3]||(id==='ia'?'cloud':'data'),btn('contact/'+id,'Parler de mon projet')+btn('methode','Notre méthode','secondary'),spec?'erp':'expertises');
 return first+`<section class="section wrap"><h2>Ce que nous prenons en charge</h2>${details(steps)}</section>`+
 (id==='erp'?`<section class="soft erp-links"><div class="wrap">${tag('Missions spécialisées')}<h2>Une mission adaptée à votre environnement.</h2></div>${cards(special)}</section>`:'')+
 `<section class="section ${id==='erp'?'':'soft'}"><div class="wrap columns"><div>${tag('Exemple métier')}<h2>${example}</h2><p>${context}</p></div>${related(links)}</div></section>`+banner()
};
const expertise=()=>lead('expertises','Nos expertises','Conseil, technologie et vente digitale.','Nous intervenons là où vos outils et votre organisation se rencontrent. Du choix d’un logiciel au suivi d’une vente, Ekwip prend en charge la conception et la réalisation.','compass',btn('contact','Parler de mon projet')+caseBtn())+domains()+marketingStory()+rentoStory();


const jump=(hash,text)=>`<a href="#${hash}" class="btn secondary">${text}</a>`;
import {rentoPage} from './rento.mjs';
const rento=()=>rentoPage({editorial,jump,faq});
const equipment=()=>editorial('equipements','Équipements professionnels','Acheter ou louer votre matériel informatique.','Nous sélectionnons les équipements selon vos usages, vos logiciels et le rythme de renouvellement de vos équipes.',4,'<a class="btn primary" href="/boutique">Voir la boutique</a>'+btn('rento','Découvrir la location','secondary'))+
 `<section class="section wrap columns"><div>${tag('Achat sur devis')}<h2>Devenir propriétaire du matériel.</h2><p>Pour un parc stable que vous souhaitez conserver et gérer en interne, nous préparons une sélection de postes, d’imprimantes et d’accessoires adaptés.</p>${link('contact/achat','Demander un devis d’achat')}</div><div>${tag(rentalName)}<h2>Étaler les paiements et déléguer le suivi.</h2><p>Pour équiper une équipe ou ouvrir un site, la location permet de prévoir un budget mensuel et de confier à Ekwip la maintenance et le renouvellement.</p>${link('rento','Comparer achat et location')}</div></section>`;


const examples=[
 ['Produit','Quels produits méritent le budget ?','Un casque attire des visiteurs, mais certaines variantes sont indisponibles. Nous croisons les recherches, les stocks, la marge par référence et les objections remontées par les vendeurs.','Une sélection de produits à promouvoir, avec leurs publics et leurs arguments de vente.'],
 ['Achat média','À qui montrer quelle offre ?','Les recherches précises arrivent sur une fiche produit. Pour les clients qui hésitent encore, nous testons un comparatif par usage et une campagne de découverte.','Des campagnes distinctes par intention, avec budget, règle de test et page d’arrivée.'],
 ['Vente','Que devient une demande de prix ?','Le formulaire conserve la référence du casque et la campagne d’origine. Un commercial retrouve la demande dans le CRM, prépare le devis et programme une relance.','Un historique qui relie la première visite, le devis et la commande.'],
 ['Pilotage','Sur quelles ventes réinvestir ?','Les commandes annulées ou retournées sortent du bilan des ventes nettes. Nous rapprochons la marge des produits livrés des dépenses média et révisons les budgets par famille.','Une règle de décision que l’équipe peut appliquer à la campagne suivante.']
];
function explore(name,list,initial=0,level='h3'){
 return `<div class="chooser" data-group="${name}"><div class="choices" role="group" aria-label="${name==='vente'?'Étapes de la vente':'Exemples de missions'}">${list.map(([tab],i)=>`<button type="button" data-index="${i}" aria-pressed="${i===initial}" aria-controls="${name}-${i}">${tab}</button>`).join('')}</div>
 <div aria-live="polite">${list.map(([,t,p,result,key],i)=>`<article id="${name}-${i}" ${i===initial?'':'hidden'}><${level} class="example">${t}</${level}><p>${p}</p><div class="takeaway"><div class="micro">${key?'Exemple de livrable':'Ce que vous gardez'}</div><p>${result}</p></div>${key?link(key,label(key)):''}</article>`).join('')}</div></div>`
}
const marketing=()=>editorial('marketing','Ingénierie du marketing digital','Construire un système de vente <span>qui dure.</span>','Avant de lancer une campagne, nous étudions vos produits, vos clients et la façon dont vos commerciaux concluent une vente. Puis nous relions les annonces, le site et le CRM aux ventes réellement livrées.',1,btn('contact/marketing','Parler de mes ventes')+jump('produit','Voir un exemple'),'expertises')+
 `<section class="section wrap split"><div>${tag('Notre métier')}<h2>Vos produits dictent la stratégie média.</h2><p>Un équipement technique se vend parfois après une démonstration et plusieurs échanges. Un produit de réassort peut se commander en deux clics. Le parcours, le budget et la façon de mesurer une vente doivent tenir compte de cette différence.</p></div>
 ${rows([
 ['Immersion commerciale','Nous analysons le catalogue, les marges, les stocks et les devis perdus. Nous écoutons les questions des clients et les réponses de l’équipe commerciale.'],
 ['Architecture d’achat média','Nous structurons les campagnes Google Ads et Meta Ads par gamme, intention et stade de décision. Chaque test a un budget, un objectif et une règle d’arrêt.'],
 ['Site, catalogue et CRM','Nous préparons les flux produits, les pages d’atterrissage et le suivi des conversions. Chaque demande qualifiée peut être rattachée à un produit et à son traitement commercial.'],
 ['Pilotage dans la durée','Nous confrontons les dépenses aux ventes livrées, aux retours et aux marges. Nous ajustons les campagnes avec vous et documentons les décisions pour vos équipes.']
 ])}</section>
 <section class="section ink" id="produit"><div class="wrap columns"><div>${tag('Exemple illustratif · Commerce en ligne')}<h2>Un casque audio, quatre décisions.</h2><p>Suivez un produit depuis sa sélection dans le catalogue jusqu’au choix du prochain budget publicitaire.</p></div>${explore('vente',examples)}</div></section>
 <section class="section wrap"><h2>Ce qui reste après la campagne</h2>${details([
 ['Un catalogue exploitable','Des familles et des attributs cohérents entre le site, les annonces et les outils internes.'],
 ['Une méthode de pilotage','Un tableau de bord par produit et par canal, avec des règles claires pour investir, corriger ou arrêter.'],
 ['Une équipe qui sait reprendre la main','Des procédures de lancement et de contrôle, des ateliers et un historique des tests consultable par vos équipes.']
 ])}<div class="actions">${btn('contact/marketing','Étudier mon système de vente')}${btn('commerce','Commerce digital','secondary')}</div></section>`;
const cases=[
 ['Demandes entrantes','Transformer un e-mail en dossier exploitable','Une demande de devis contient plusieurs documents. Le système relève les références, résume les exigences et signale une pièce manquante. Le chargé d’affaires vérifie les éléments avant ouverture du dossier.','Un dossier CRM prérempli avec les pièces jointes, les éléments à vérifier et un responsable.','ia'],
 ['Outils de gestion','Suivre les offres de plusieurs intervenants','Un chef de projet reçoit les propositions de plusieurs fournisseurs par e-mail. Nous développons un portail où chacun dépose sa version, avec une échéance et un périmètre précis.','Une vue par projet qui distingue les réponses attendues, reçues et à valider.','dev'],
 ['Reprise de données','Changer d’ERP sans dupliquer les clients','Deux établissements portent le même nom. La migration vérifie leurs identifiants et soumet les correspondances incertaines au service concerné.','Un rapport de reprise avec les fiches rapprochées, les écarts à arbitrer et les totaux contrôlés.','migration'],
 ['Vente digitale','Décider où placer le prochain budget','Une campagne génère de nombreux devis, une autre moins de demandes mais davantage de ventes livrées. Nous rapprochons le coût média et la marge sur les ventes par canal.','Un tableau qui relie chaque campagne à ses devis, ses ventes nettes et la marge associée.','marketing']
];
const cas=()=>`<section class="soft"><div class="wrap">${crumbs(label('cas'))}<div class="intro-page">${tag('Exemples de missions')}<h1>Quel problème voulez-vous résoudre ?</h1><p class="intro">Explorez quatre situations illustratives, de la demande initiale au livrable.</p></div></div></section><section class="section wrap columns case case-examples">${visual(2,true)}${explore('missions',cases,0,'h2')}</section>`+banner();


const methode=()=>editorial('methode','Notre méthode','De l’atelier métier au déploiement.','Nous partons d’une opération que vos équipes doivent pouvoir réaliser. Elle sert de fil conducteur pour le prototype, les tests et la prise en main.',0,btn('cas','Explorer les exemples')+btn('contact','Parler de mon projet','secondary'))+
 `<section class="section wrap split"><div>${tag('Pilotage du projet')}<h2>À chaque étape, une décision concrète.</h2><p>Ekwip dirige les travaux et réalise la solution. Vos équipes valident les choix qui engagent leur métier.</p></div>${rows([
 ['Le périmètre','Nous documentons les difficultés, les délais et les objectifs. Ensemble, nous décidons ce qui entre dans la première version.'],
 ['Le prototype','Les futurs utilisateurs essaient le parcours. Nous précisons les règles de gestion, les échanges de données et les cas particuliers.'],
 ['La recette','Nous développons ou paramétrons la solution. Les équipes vérifient leurs scénarios et nous corrigeons les écarts avant la mise en service.'],
 ['Le déploiement','Nous préparons la bascule et formons les utilisateurs. Après le lancement, nous suivons les usages et traitons les difficultés rencontrées.']
 ])}</section>`+banner();
const equipe=()=>editorial('equipe','À propos d’Ekwip','Conseil et réalisation, depuis Casablanca.','Nous travaillons avec les directions, les équipes métier et les équipes techniques. Notre rôle est de traduire leurs décisions en outils et en méthodes qu’elles pourront utiliser au quotidien.',3,btn('expertises','Nos expertises')+btn('methode','Notre méthode','secondary'))+
 `<section class="section wrap split"><div>${tag('Notre engagement')}<h2>Un projet sous la responsabilité d’Ekwip.</h2></div>${rows([
 ['Comprendre votre activité','Nous étudions vos produits, la façon dont vos équipes travaillent et les contraintes de vos outils.'],
 ['Concevoir et réaliser','Nous assurons le conseil, le développement, l’intégration et le déploiement selon le périmètre confié.'],
 ['Faire vivre la solution','Nous accompagnons vos équipes après le lancement et faisons évoluer les outils à partir de leurs retours.']
 ])}</section>`+banner();
import { notices } from './notices.mjs';
export function view(id){
 const routes={accueil:home,expertises:expertise,equipe,methode,cas,equipements:equipment,rento,marketing,contact,...notices};
 return Object.hasOwn(routes,id)?routes[id]():service(id)
}
export function navigation(id){
 const list=keys=>keys.map(k=>link(k,label(k),id===k?'active':'')).join('');
 return `<div class="drop"><button class="drop-trigger ${areas.concat(special).some(a=>a[0]===id)||id==='expertises'?'active':''}" aria-expanded="false" aria-controls="submenu">Expertises ${icon('down',15)}</button><div id="submenu" class="menu" hidden>
 <div>${tag('Conseil et technologie')}${list(['conseil','dev','erp','ia'])}${link('expertises','Toutes les expertises','active')}</div><div>${tag('Vente digitale')}${list(['marketing','commerce'])}</div></div></div>${list(['cas','methode','rento','equipe'])}${shopLink('inMenu')}`
}
export const foot=()=>`<div><b>Nos métiers</b>${['conseil','dev','erp','ia','marketing','commerce'].map(k=>link(k,label(k),'')).join('')}</div>
<div><b>Ekwip</b>${['methode','cas','equipements','rento','equipe'].map(k=>link(k,label(k),'')).join('')}<a href="/boutique">Boutique</a><a href="/portail-client">Espace client</a></div>`;
