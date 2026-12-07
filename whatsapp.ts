/** Builds the click-to-chat link customers use to send their measurements. */
export function measurementMessage(opts: { customerName: string; orderRef: string; items: string[] }) {
  return [
    `Hello AYO'S WEARS 👋`,
    ``,
    `My name is ${opts.customerName}.`,
    `Order reference: ${opts.orderRef}`,
    `Outfits purchased: ${opts.items.join(', ')}`,
    ``,
    `I'd like to submit my clothing measurements for this order. Please let me know which measurements you need for each outfit.`,
  ].join('\n')
}

export function whatsappLink(number: string, message: string) {
  const digits = number.replace(/\D/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}
