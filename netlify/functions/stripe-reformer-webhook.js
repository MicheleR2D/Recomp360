// Netlify Function — chiamata direttamente da Stripe a pagamento completato.
// Notifica n8n anche se il cliente chiude il browser prima della pagina di conferma.
//
// Su Stripe: endpoint https://<sito>/api/stripe-reformer-webhook, evento checkout.session.completed
// Variabili d'ambiente:
//   STRIPE_SECRET_KEY
//   STRIPE_REFORMER_WEBHOOK_SECRET   "signing secret" dell'endpoint (whsec_...)

import Stripe from 'stripe';
import { isReformer, notifyPurchase } from '../lib/reformer.js';

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const secret = process.env.STRIPE_REFORMER_WEBHOOK_SECRET;
  if (!stripeKey || !secret) return new Response('Non configurato', { status: 503 });

  let event;
  try {
    // La firma va verificata sul corpo grezzo, prima di qualsiasi parsing
    const stripe = new Stripe(stripeKey, { apiVersion: '2024-06-20' });
    event = await stripe.webhooks.constructEventAsync(
      await req.text(),
      req.headers.get('stripe-signature') ?? '',
      secret
    );
  } catch (err) {
    console.error('Firma Stripe non valida:', err.message);
    return new Response('Firma non valida', { status: 400 });
  }

  const session = event.data.object;
  // L'endpoint riceve anche gli acquisti Guest Pass: li ignora
  if (event.type !== 'checkout.session.completed' || !isReformer(session) || session.payment_status !== 'paid') {
    return new Response('Ignorato', { status: 200 });
  }

  // Con un errore Stripe ritenta da sola, quindi la notifica non va persa
  return (await notifyPurchase(session))
    ? new Response('OK', { status: 200 })
    : new Response('Notifica non riuscita', { status: 502 });
};

export const config = { path: '/api/stripe-reformer-webhook' };
