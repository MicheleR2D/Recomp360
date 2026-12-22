// Netlify Function — crea una Stripe Checkout Session per "My Reformer Start"
// (acquisto 1 lezione Reformer + 1 in omaggio da usare entro 7 giorni).
//
// Variabili d'ambiente (impostate su Netlify, mai nel codice):
//   STRIPE_SECRET_KEY      chiave segreta Stripe (la stessa del Guest Pass)
//   REFORMER_PRICE_CENTS   prezzo di UNA lezione in centesimi, es. 2500 = €25,00
//
// Senza REFORMER_PRICE_CENTS valido il pagamento resta disattivato (503):
// il prezzo non è mai scritto nel codice.

import Stripe from 'stripe';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const price = Number.parseInt(process.env.REFORMER_PRICE_CENTS ?? '', 10);

  if (!stripeKey || !Number.isInteger(price) || price < 100 || price > 100000) {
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
            unit_amount: price,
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
