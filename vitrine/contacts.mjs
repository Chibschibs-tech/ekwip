import {crumbs,tag} from './elements.mjs';
import {areas,special} from './navigation.mjs';
export function contact(id){
 const options=[['projet','Un projet à définir'],...areas,...special,['achat','Achat de matériel'],['connect','Projet audiovisuel'],['partenariat','Partenariat'],['rento','Location de matériel']];
 return `<section class="soft contact"><div class="wrap">${crumbs('Contact')}<div class="columns section"><div>${tag('Contact · Casablanca')}<h1>Parlons de<br>votre projet.</h1><p class="intro">Un besoin précis ou une première idée ? Décrivez ce que vous aimeriez changer dans votre activité.</p><a class="link" href="mailto:contact@ekwip.ma">contact@ekwip.ma</a><a class="link" href="tel:+212660703622">+212 6 60 70 36 22</a><a class="link" href="https://wa.me/212660703622" rel="noopener noreferrer">Écrire sur WhatsApp</a><p class="address">30 boulevard Rahal El Meskini, Casablanca</p></div>
 <form class="note form" id="brief" method="post" action="/api/contact">
 <fieldset>
 <div class="pair">
 <div><label for="full-name">Votre nom</label><input id="full-name" name="name" autocomplete="name" required minlength="2" maxlength="120"></div>
 <div><label for="email">Votre e-mail</label><input type="email" id="email" name="email" autocomplete="email" required maxlength="254" placeholder="vous@entreprise.ma"></div>
 <div><label for="company">Entreprise <span>(facultatif)</span></label><input id="company" name="company" autocomplete="organization" maxlength="160"></div>
 <div><label for="phone">Téléphone <span>(facultatif)</span></label><input type="tel" id="phone" name="phone" maxlength="50" autocomplete="tel"></div>
 </div>
 <input type="text" name="website" tabindex="-1" autocomplete="off" hidden aria-hidden="true">
 <label for="topic">Votre sujet</label><select name="topic" id="topic">${options.map(([key,name])=>`<option value="${key}" ${key===id?'selected':''}>${name}</option>`).join('')}</select><label for="message">Votre besoin</label><textarea id="message" name="message" required minlength="10" maxlength="4000" placeholder="${['achat','rento'].includes(id)?'Matériel, quantités, dates et ville de livraison…':'Vos outils actuels, les équipes concernées, le résultat souhaité…'}"></textarea>
 <button type="submit" class="btn primary">Envoyer ma demande</button>
 <small>Ekwip utilise ces informations pour traiter votre demande. <a href="/politique-confidentialite">Confidentialité</a></small>
 </fieldset>
 <div hidden id="draft"><p id="output" tabindex="-1" role="status"></p><a id="mail" class="link" href="mailto:sales@ekwip.ma">Écrire directement à Ekwip</a></div>
 </form></div></div></section>`
}
