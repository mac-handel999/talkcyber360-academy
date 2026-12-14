/**
 * PaymentProvider interface for TalkCyber360 Academy.
 *
 * Currently only the 'manual' provider is implemented (offline payment flow).
 * To add Paystack, Flutterwave, or another gateway:
 *
 * 1. Create a new file: server/lib/paymentProviders/paystack.js
 * 2. Implement the interface below (initiate, verify, webhook).
 * 3. Register it in the provider map at the bottom of this file.
 * 4. Set PAYMENT_PROVIDER=paystack in server env.
 *
 * Interface:
 *   - initiate({ amount, currency, email, reference }) -> { authorizationUrl, reference }
 *   - verify(reference) -> { status: 'success'|'failed'|'pending', amount, currency, reference }
 *   - webhook(payload, headers) -> { status, reference }
 */

export const MANUAL_PROVIDER = {
  name: 'manual',
  initiate: async ({ amount, currency, email, reference }) => {
    // Offline: no redirect. Staff marks payment as paid with a reference.
    return { authorizationUrl: null, reference: reference || `MANUAL-${Date.now()}` }
  },
  verify: async (reference) => {
    // Offline: staff verifies manually via the Registrations page.
    return { status: 'pending', amount: null, currency: null, reference }
  },
  webhook: async () => {
    return { status: 'not_supported', reference: null }
  },
}

const providers = {
  manual: MANUAL_PROVIDER,
  // paystack: require('./paymentProviders/paystack'),
  // flutterwave: require('./paymentProviders/flutterwave'),
}

export function getPaymentProvider(name) {
  const provider = providers[name || process.env.PAYMENT_PROVIDER || 'manual']
  if (!provider) throw new Error(`Unknown payment provider: ${name}`)
  return provider
}

export default { getPaymentProvider, MANUAL_PROVIDER }
