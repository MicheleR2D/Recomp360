// Netlify Function — verifica il pagamento per la pagina grazie-reformer.
//
// La notifica a n8n parte da stripe-reformer-webhook.js. Solo se quel webhook non è
// configurato (manca STRIPE_REFORMER_WEBHOOK_SECRET) la invia questa funzione:
// così la notifica arriva sempre da una parte sola.

import Stripe from 'stripe';
import { isReformer, notifyPurchase } from '../lib/reformer.js';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return json({ error: 'Stripe non configurato.' }, 503);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Dati non validi.' }, 400);
  }

  const session_id = body?.session_id;
  if (!session_id || typeof session_id !== 'string') return json({ error: 'session_id mancante.' }, 400);

  let session;
  try {
    const stripe = new Stripe(stripeKey, { apiVersion: '2024-06-20' });
    session = await stripe.checkout.sessions.retrieve(session_id);
  } catch (err) {
    console.error('Stripe retrieve error:', err.message);
    return json({ error: 'Errore nel recupero della sessione.' }, 500);
  }

  if (!isReformer(session)) return json({ ok: false, reason: 'not_reformer' });
  if (session.payment_status !== 'paid') return json({ ok: false, reason: 'payment_not_completed' });

  if (!process.env.STRIPE_REFORMER_WEBHOOK_SECRET) await notifyPurchase(session);

  const { nome, cognome, email } = session.metadata;
  return json({ ok: true, nome, cognome, email });
};

export const config = { path: '/api/reformer-checkout-success' };
