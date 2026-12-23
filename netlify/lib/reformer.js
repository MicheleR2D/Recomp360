// Codice condiviso dalle funzioni My Reformer Start (non è una funzione esposta).

const DEFAULT_WEBHOOK = 'https://automazione.n8ndevelop.it/webhook/prova-recomp';

/** true se la sessione Stripe è un acquisto Reformer creato dal nostro checkout */
export const isReformer = (session) => session?.metadata?.prodotto === 'reformer';

/** Notifica n8n. Ritorna true solo se n8n ha risposto con successo. */
export async function notifyPurchase(session) {
  const { nome, cognome, telefono, email } = session.metadata;
  try {
    const res = await fetch(process.env.N8N_WEBHOOK_REFORMER || DEFAULT_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        esito: 'acquisto_completato',
        prodotto: 'reformer',
        origine: 'my-reformer-start',
        session_id: session.id, // chiave per scartare eventuali doppioni in n8n
        importo: session.amount_total / 100,
        valuta: session.currency?.toUpperCase(),
        nome,
        cognome,
        telefono,
        email,
        timestamp: new Date().toISOString(),
      }),
    });
    if (!res.ok) console.error('n8n ha risposto', res.status, 'per', session.id);
    return res.ok;
  } catch (err) {
    console.error('n8n non raggiungibile per', session.id, err.message);
    return false;
  }
}
