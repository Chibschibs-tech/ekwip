import {tag,link,btn} from './elements.mjs';
// Chaque étape précise ce que fait le client et ce que fait Ekwip.
const stages=[
 ['Le besoin','Vous indiquez les postes, les métiers et les villes à équiper.','Nous vous appelons pour préciser les usages et les dates.'],
 ['La proposition','Vous comparez les configurations et les durées.','Nous chiffrons le loyer, l’apport éventuel et les services.'],
 ['Le contrat','Vous transmettez votre dossier, puis vous signez.','Nous étudions le dossier et écrivons les engagements de chacun.'],
 ['La mise en service','Vous recevez les appareils sur chaque site.','Nous préparons les logiciels convenus et organisons la livraison.'],
 ['Le suivi','Vous signalez une panne ou un nouveau besoin.','Nous coordonnons la réparation ou préparons un nouveau contrat.']
];
const steps=()=>`<section class="section wrap" id="fonctionnement">${tag('Comment ça marche')}<h2>Cinq étapes, du premier appel au suivi.</h2>
<ol class="stages">${stages.map(([t,you,us],i)=>`<li><span class="mark" aria-hidden="true">${i+1}</span><h3>${t}</h3><p><b>Vous</b>${you}</p><p><b>Ekwip</b>${us}</p></li>`).join('')}</ol></section>`;
const versus=[
 ['Le matériel','Il appartient à votre entreprise.','Il reste la propriété du loueur. Vous l’utilisez pendant la durée du contrat.'],
 ['Le paiement','Le prix complet à la commande.','Un loyer chaque mois, avec un apport éventuel au départ.'],
 ['Une panne','Vous gérez la garantie et la réparation.','Ekwip coordonne le diagnostic et la réparation, selon le contrat.'],
 ['Un nouveau besoin','Vous achetez un autre appareil.','Un nouveau contrat démarre avec le matériel adapté.'],
 ['La fin','Vous gardez, revendez ou recyclez.','Vous restituez le matériel, ou vous repartez avec des modèles récents sur un nouveau contrat.'],
 ['Le coût total','Le prix d’achat, puis l’entretien.','La somme des loyers peut dépasser le prix d’achat. Elle comprend les services du contrat.']
];
const principle=()=>`<section class="section soft" id="principe"><div class="wrap">${tag('Le principe')}<h2>Louer, c’est payer l’usage.</h2><p>Votre trésorerie reste disponible pour le stock, les salaires ou l’ouverture d’un site. En échange, vous vous engagez sur une durée et le matériel ne vous appartient pas.</p>
<div class="versus" role="table" aria-label="Achat et location Rento"><div role="row" class="versus-head"><span role="columnheader"><span class="hush">Critère</span></span><span role="columnheader">Achat</span><span role="columnheader">Location Rento</span></div>${versus.map(([k,a,b])=>`<div role="row"><b role="rowheader">${k}</b><span role="cell" data-label="Achat">${a}</span><span role="cell" data-label="Location Rento">${b}</span></div>`).join('')}</div></div></section>`;
const terms=[
 ['Durée et loyer','Le montant mensuel HT, la durée et l’apport éventuel.'],
 ['Mise en service','La préparation, les accessoires, les sites et les dates de livraison.'],
 ['Maintenance','Ce qui est pris en charge et le délai d’intervention.'],
 ['Remplacement','Les cas où un appareil de prêt ou de rechange est prévu.'],
 ['Casse et vol','Les risques couverts et ce qui reste à votre charge.'],
 ['Fin de contrat','La restitution, l’état attendu et l’effacement des données.']
];
const contract=()=>`<section class="section wrap split" id="contrat"><div>${tag('Le contrat')}<h2>Tout est écrit avant la signature.</h2><p>Une proposition Rento répond à ces six points. Vous savez ce que couvre le loyer avant de vous engager.</p></div><dl class="terms">${terms.map(([t,p])=>`<div><dt>${t}</dt><dd>${p}</dd></div>`).join('')}</dl></section>`;
// Règle d’Ekwip : un contrat par période. Tout changement de matériel passe par un nouveau contrat, sans option d’achat.
const life=[
 ['À l’échéance','Le contrat se termine. Vous choisissez la suite.','Repartez sur un nouveau contrat avec des modèles récents ou plus puissants, ou restituez simplement les appareils.',
  '<div class="span" style="--w:50%"><b>Contrat 1</b><i>Matériel actuel</i></div><div class="span next" style="--w:50%"><b>Contrat 2</b><i>Matériel récent</i></div>'],
 ['Avant l’échéance','Votre besoin change plus tôt que prévu.','Nous préparons un nouveau contrat pour le nouveau matériel. Il précise le retour des anciens appareils et ce que deviennent les loyers restants. Rien ne change avant votre signature.',
  '<div class="span" style="--w:34%"><b>Contrat 1</b><i>Matériel actuel</i></div><div class="span next" style="--w:66%"><b>Contrat 2</b><i>Matériel adapté</i></div>'],
 ['En cas de panne','Le contrat continue.','Vous signalez l’appareil avec sa référence. Nous lançons le diagnostic, puis la réparation ou le remplacement prévu au contrat.',
  '<div class="span" style="--w:100%"><b>Contrat 1</b><i>Panne traitée, durée inchangée</i></div>']
];
const evolve=()=>`<section class="section soft" id="evolution"><div class="wrap split evolve"><div>${tag('La vie du contrat')}<h2>Une période, un contrat.</h2><p>La durée est fixée dès le départ. Pour changer de matériel, vous signez un nouveau contrat, à l’échéance ou avant.</p></div>
<div class="chooser console" data-group="evolution"><div class="choices" role="group" aria-label="Moments du contrat">${life.map(([name],i)=>`<button type="button" data-index="${i}" aria-pressed="${i===0}" aria-controls="moment-${i}">${name}</button>`).join('')}</div>
<div aria-live="polite">${life.map(([,title,p,line],i)=>`<article id="moment-${i}" ${i?'hidden':''}><h3>${title}</h3><p>${p}</p><div class="timeline">${line}</div></article>`).join('')}</div></div></div></section>`;
const kit=[
 ['Ordinateurs & stations de travail','Portables, postes fixes et configurations spécialisées.','<rect x="4" y="4" width="24" height="17" rx="2"/><path d="M1 25h30M12 25h8"/>'],
 ['Mobiles & tablettes','Téléphones professionnels et tablettes pour vos équipes terrain.','<rect x="8" y="2" width="16" height="28" rx="3"/><path d="M14 26h4M14 6h4"/>'],
 ['Écrans & périphériques','Moniteurs, stations d’accueil et accessoires de bureau.','<rect x="2" y="3" width="28" height="19" rx="2"/><path d="M16 22v6M10 28h12"/>'],
 ['Impression','Imprimantes et multifonctions adaptés à vos volumes.','<path d="M8 10V3h16v7M8 23H3V10h26v13h-5M8 17h16v12H8zM21 14h3M12 21h8M12 25h6"/>'],
 ['Encaissement SoftPOS','Smartphones NFC à associer à votre solution de paiement compatible.','<rect x="5" y="2" width="17" height="28" rx="3"/><path d="M12 26h3M11 13q2 2 0 4M14 11q4 4 0 8M17 9q6 6 0 12M25 9q6 6 0 12"/>']
];
const selector=()=>`<section id="selection" class="wrap section split selection"><div>${tag('Ma liste de besoins')}<h2>Que faut-il pour équiper vos équipes ?</h2><p>Indiquez les quantités par famille. Nous étudions les configurations, les sites de livraison et les services à prévoir.</p><p>Vous avez déjà un modèle en tête ? <a class="link" href="/boutique?location=1">Voir les produits de la boutique proposés en location</a></p>
<div class="kit-preview"><b id="kit-total">Aucun équipement sélectionné</b><p>Les modèles, disponibilités et conditions de location sont précisés au devis.</p></div>
</div><form id="kit" action="/contact" method="get"><input type="hidden" name="sujet" value="rento">${kit.map(([title,p,d],i)=>`<div class="kit-item"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${d}</svg><div><label for="qty${i}">${title}</label><p>${p}</p></div><div class="adjust"><button type="button" aria-label="Retirer : ${title}" data-change="-1" disabled>−</button><input id="qty${i}" name="q${i}" type="number" data-item="${title}" min="0" max="9999" step="1" required value="0" aria-label="Quantité : ${title}"><button type="button" aria-label="Ajouter : ${title}" data-change="1">+</button></div></div>`).join('')}
 <div class="kit-bottom"><span role="status" id="selection-status">Plusieurs familles possibles</span><button class="btn primary" type="submit">Préparer ma demande</button></div></form></section>`;
const portalItems=[
 ['Parc','Affectation et état du matériel','Retrouvez les appareils de chaque site, leur affectation et le statut des demandes en cours.',
 [['PC-014','Portable · Casablanca','En service'],['TEL-008','Smartphone · Rabat','En réserve'],['IMP-003','Imprimante · Casablanca','En diagnostic']]],
 ['Support','Du signalement à la résolution','Un ticket garde la trace du diagnostic, des interventions et du matériel de remplacement prévu au contrat.',
 [['09:10','IMP-003 · Incident déclaré','Reçu'],['09:25','Diagnostic à distance','En cours'],['À suivre','Intervention sur site','À planifier']]],
 ['Échéances','Préparer le prochain cycle','Pour chaque matériel, anticipez la date de fin de location et le choix à communiquer à Ekwip.',
 [['PC-014','30 juin · Portable','Renouveler'],['TEL-008','31 août · Smartphone','Restituer'],['IMP-003','31 octobre · Imprimante','Changer de modèle']]]
];
const portal=()=>`<section class="soft section" id="portail"><div class="wrap portal-grid"><div>${tag('Aperçu du portail client')}<h2>Un parc, plusieurs sites. <span>Une seule vue.</span></h2><p>À qui ce portable est-il affecté ? Où en est la réparation ? Quel contrat arrive à échéance ? Explorez les trois vues du futur espace Rento.</p><p class="sample">Démonstration interactive · Données fictives</p></div>
 <div class="chooser console" data-group="parc"><div class="console-top"><b>Rento<span>.</span></b><span>Parc de démonstration</span></div><div class="choices" role="group" aria-label="Vues du portail">${portalItems.map(([name],i)=>`<button type="button" data-index="${i}" aria-pressed="${i===0}" aria-controls="dashboard-${i}">${name}</button>`).join('')}</div>
 <div aria-live="polite">${portalItems.map(([,title,p,lines],i)=>`<article id="dashboard-${i}" ${i?'hidden':''}><h3>${title}</h3><p>${p}</p>${lines.map(([ref,t,v])=>`<div class="device"><b>${ref}</b><span>${t}</span><strong>${v}</strong></div>`).join('')}</article>`).join('')}</div></div></div></section>`;


const compare=()=>`<section class="section ink" id="comparateur"><div class="wrap columns compare"><div>${tag('Simulateur · Exemple en DH HT')}<h2>Acheter ou louer ?</h2><p>Comparez ce que vous payez au démarrage, puis sur toute la durée. Modifiez les montants selon vos hypothèses. Ces chiffres ne sont pas des tarifs Rento.</p>
<form id="calc"><label>Nombre de postes<input type="number" name="units" min="1" max="10000" value="12" required></label>
<label>Durée simulée<select name="months">${[6,12,24,36].map(n=>`<option value="${n}" ${n===36?'selected':''}>${n} mois</option>`).join('')}</select></label>
<label>Achat par poste<input type="number" name="price" min="1" max="999999" value="9000" step="0.01" required></label>
<label>Apport par poste<input type="number" name="upfront" min="0" max="999999" value="1200" step="0.01" required></label>
<label>Loyer par poste et par mois<input type="number" name="rent" min="1" max="99999" value="260" step="0.01" required></label><button type="reset">Réinitialiser</button></form></div>
<div class="ledger" aria-live="polite"><b>À la mise en service</b>
<div class="amount"><span>Achat comptant</span><strong id="purchase">108 000 DH</strong></div><div class="track"><i id="buybar"></i></div>
<div class="amount"><span>Apport et premier loyer</span><strong id="initial">17 520 DH</strong></div><div class="track"><i id="rentbar" style="width:16.22%"></i></div>
<div class="highlight"><b id="delta">90 480 DH</b><span id="meaning">de moins à décaisser au départ en location.</span></div>
<div class="amount"><span>Apport pour le parc</span><strong id="contribution">14 400 DH</strong></div>
<div class="amount"><span>Loyer mensuel du parc</span><strong id="monthly">3 120 DH</strong></div>
<div class="amount overall"><span id="term">Apport et 36 loyers</span><strong id="sum">126 720 DH</strong></div>
<p>Hypothèse : un premier mois complet, sans prorata. Le total inclut l’apport une seule fois. Le calcul ne tient pas compte de la revente, des services ni des frais supplémentaires.</p><a id="calc-cta" class="btn primary" href="/contact?sujet=rento">Demander une étude pour ce parc</a></div></div></section>`;
export function rentoPage({editorial,jump,faq}){
 return editorial('rento','Rento par Ekwip · Location IT','Votre parc informatique, <span>au mois.</span>','Louez vos ordinateurs, écrans, téléphones et imprimantes au Maroc. Vous payez un loyer mensuel pendant la durée du contrat. Ekwip prépare le matériel, organise la maintenance et vous propose un nouveau contrat quand vos besoins changent.',4,
 btn('contact/rento','Demander une étude')+jump('fonctionnement','Comment ça marche'),'equipements')+
 `<nav class="sections wrap" aria-label="Explorer Rento"><a href="#fonctionnement">Fonctionnement</a><a href="#contrat">Contrat</a><a href="#evolution">Évolution</a><a href="#comparateur">Budget</a><a href="#selection">Équipements</a><a href="#questions">Questions</a></nav>`+
 steps()+principle()+contract()+evolve()+compare()+selector()+
 portal()+
 `<div id="questions">${faq('Avant de louer',[
 ['Quelles durées sont possibles ?','Le simulateur vous permet de comparer des horizons de 6, 12, 24 ou 36 mois. Les durées proposées et les conditions d’acceptation dépendent du matériel et du dossier de votre entreprise.'],
 ['Comment fonctionne le SoftPOS ?','Un smartphone NFC compatible sert de terminal de paiement sans contact. Ekwip prépare le matériel. L’activation du service de paiement relève de votre prestataire.'],
 ['Que se passe-t-il en cas de panne, de casse ou de vol ?','Signalez l’incident avec la référence du matériel. Le devis précise les délais, les conditions de remplacement, les risques couverts et les frais qui restent à votre charge.'],
 ['Puis-je changer de matériel avant la fin du contrat ?','Oui, avec un nouveau contrat. Il précise le matériel, la durée, le loyer et ce que deviennent les loyers restants du premier contrat.'],
 ['Puis-je acheter le matériel à la fin ?','Le contrat de location ne comprend pas d’option d’achat. À l’échéance, vous restituez les appareils ou vous signez un nouveau contrat. Pour devenir propriétaire dès le départ, choisissez l’achat dans la <a class="link" href="/boutique">boutique</a>.'],
 ['La location coûte-t-elle plus cher que l’achat ?','Additionnez l’apport et tous les loyers, puis comparez avec le prix d’achat et ce que vous coûtent la préparation, les pannes et la fin de vie du matériel. Selon la durée et les services, le total peut être supérieur. Le simulateur vous aide à faire ce calcul.'],
 ['Peut-on associer achat et location ?','Oui. Vous pouvez acheter les postes que vous souhaitez conserver et louer les équipements qui évoluent plus vite. '+link('equipements','Explorer les deux formules')]
 ])}</div>
 <section class="section ink"><div class="wrap between banner"><h2>Un projet d’équipement sur plusieurs sites ?</h2>${btn('contact/rento','Demander une étude Rento','light')}</div></section>`
}
