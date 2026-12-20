import { Resend } from 'resend'

import { neon } from '@neondatabase/serverless'
import { randomUUID } from 'node:crypto'

// Explicit opt-in. No customer addresses, email content or credentials in the logs.
if (process.env.VERCEL_ENV === 'production' || process.env.EKWIP_MAIL_CHECK !== '1') process.exit(0);
const log = (part, state) => console.log('Ekwip mail check:', part, state);
async function schema() {
  if (!process.env.DATABASE_URL) return log('storage','not configured');
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`select column_name from information_schema.columns
    where table_schema='public' and table_name='quote_requests'`;
  const missing = ['id','customer_name','customer_email','customer_company','customer_phone',
    'items','message','status','created_at','updated_at'].filter(name=>!rows.some(r=>r.column_name===name));
  log('storage', missing.length ? 'missing: '+missing.join(',') : 'columns present');
}
try { await schema() } catch { log('storage','unavailable') }

async function verify() {
  if (!process.env.RESEND_API_KEY) return log('configuration','missing');
  const client = new Resend(process.env.RESEND_API_KEY.trim());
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
  }, {idempotencyKey:'ekwip-mail-preview-'+randomUUID()});
  if (message.error) {
    const detail=message.error.message.toLowerCase();
    log('simulator', [message.error.name,message.error.statusCode, detail.includes('domain') && detail.includes('verif') ? 'domain verification required' : 'rejected'].join(' '));
  } else log('simulator',message.data?.id?'accepted':'no id');
}
try { await verify() } catch { log('diagnostic','unavailable') }
