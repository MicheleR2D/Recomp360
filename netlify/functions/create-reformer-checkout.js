// Netlify Function — crea una Stripe Checkout Session per "My Reformer Start"
// (acquisto 1 lezione Reformer + 1 in omaggio da usare entro 7 giorni).
//
// Variabili d'ambiente (impostate su Netlify, mai nel codice):
//   STRIPE_SECRET_KEY      chiave segreta Stripe (la stessa del Guest Pass)
//
// Il prezzo è qui sotto (PRICE_CENTS). Se cambia, aggiornare anche ReformerModal.astro.

import Stripe from 'stripe';

const PRICE_CENTS = 3000; // €30,00 = una lezione; la seconda è in omaggio

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const stripeKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeKey) {
    return json({ error: 'Pagamento temporaneamente non disponibile. Contattaci direttamente.' }, 503);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Dati non validi.' }, 400);
  }

  const clean = (v, max = 120) => String(v ?? '').trim().slice(0, max);
  const nome = clean(body.nome, 60);
  const cognome = clean(body.cognome, 60);
  const telefono = clean(body.telefono, 30);
  const email = clean(body.email, 120);

  if (!nome || !cognome || !telefono || !email) return json({ error: 'Dati mancanti.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Email non valida.' }, 400);

  const stripe = new Stripe(stripeKey, { apiVersion: '2024-06-20' });
  const origin = req.headers.get('origin') || 'https://recomp360.netlify.app';

  const metadata = { prodotto: 'reformer', nome, cognome, telefono, email };

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      customer_email: email,
      line_items: [
        {
          price_data: {
            currency: 'eur',
            unit_amount: PRICE_CENTS,
            product_data: {
              name: 'My Reformer Start — 2 lezioni al prezzo di 1',
              description: '1 lezione Reformer acquistata + 1 in omaggio, da utilizzare entro 7 giorni.',
            },
          },
          quantity: 1,
        },
      ],
      metadata,
      // Stessi dati anche sul pagamento: nome e telefono si leggono dalla dashboard Stripe
      payment_intent_data: { description: 'My Reformer Start — 2 lezioni al prezzo di 1', metadata },
      success_url: `${origin}/grazie-reformer?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/my-reformer-start?pagamento=annullato`,
      locale: 'it',
    });

    return json({ url: session.url });
  } catch (err) {
    console.error('Stripe error:', err.message);
    return json({ error: 'Errore nella creazione del pagamento. Riprova tra qualche istante.' }, 500);
  }
};

export const config = { path: '/api/create-reformer-checkout' };
