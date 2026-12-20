import { Resend } from 'resend'

// Diagnostic restricted to Ekwip, on the QA branch. No customer data or secrets are logged.
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'fix/demandes-emails-ekwip') process.exit(0);
const log = (part, state) => console.log('Ekwip mail check:', part, state);
async function verify() {
  if (!process.env.RESEND_API_KEY) return log('configuration','missing');
  const client = new Resend(process.env.RESEND_API_KEY);
  const list = await client.domains.list({limit:100});
  if (list.error) log('domains',list.error.name);
  else {
    const domain = list.data.data.find(d => d.name === 'ekwip.ma');
    log('ekwip.ma', domain?.status || (list.data.has_more ? 'not in first page' : 'absent'));
    if (domain) {
      const result=await client.domains.get(domain.id);
      if(result.error) log('inspection',result.error.name);
      else {
        for (const r of result.data.records.filter(r=>['SPF','DKIM'].includes(r.record))) {
          log('DNS record', [r.record,r.name,r.type,r.priority||'',r.status].join(' '));
        }
      }
    }
  }
  const message = await client.emails.send({
    from:'Ekwip <contact@ekwip.ma>',to:'delivered+ekwip-qa@resend.dev',
    replyTo:'sales@ekwip.ma',subject:'Ekwip | Contrôle technique de l’expéditeur',
    text:'Contrôle de distribution sur le simulateur Resend. Aucun destinataire client.'
  }, {idempotencyKey:'ekwip-mail-preview-20-12-2026-01'});
  if (message.error) {
    const detail=message.error.message.toLowerCase();
    log('simulator', [message.error.name,message.error.statusCode, detail.includes('domain') && detail.includes('verif') ? 'domain verification required' : 'rejected'].join(' '));
  } else log('simulator',message.data?.id?'accepted':'no id');
}
try { await verify() } catch { log('diagnostic','unavailable') }
