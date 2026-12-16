import {isObject} from '../../utils/object.ts'

export type PaymentDetails = Readonly<{origin: string; publishableKey: string; clientSecret: string}>
export function readPaymentDetails(value: unknown): PaymentDetails {
  if (!isObject(value) || !['origin', 'publishableKey', 'clientSecret'].every(key => typeof value[key] === 'string' && value[key]))
    throw new Error('Payment presentation is unavailable')
  return value as PaymentDetails
}

// A price as people read it: "$19", "$4.50".
export function formatPrice({amountMinor, currency}: {amountMinor: string; currency: string}) {
  const digits = ['ISK', 'UGX'].includes(currency) ? 2 : new Intl.NumberFormat('en', {style: 'currency', currency}).resolvedOptions().maximumFractionDigits ?? 2
  const amount = Number(amountMinor) / 10 ** digits
  return new Intl.NumberFormat('en', {style: 'currency', currency, ...Number.isInteger(amount) ? {minimumFractionDigits: 0, maximumFractionDigits: 0} : {}}).format(amount)
}
