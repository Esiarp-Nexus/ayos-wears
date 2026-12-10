import { sendOrderNotifications } from './_shared/order-notifications'
import { z } from 'zod'

const OrderRequest = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().regex(/^\+?[\d\s()-]{10,24}$/),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(20),
    size: z.string().max(80).optional(),
    style: z.string().max(80).optional(),
  }).strict()).min(1).max(50),
}).strict()

const json = (statusCode: number, body: unknown) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export async function handler(event: { httpMethod: string; headers: Record<string, string | undefined>; body: string | null }) {
  if (event.httpMethod !== 'POST') return json(405, { status: 'failed', message: 'Method not allowed' })

  const supabaseUrl = process.env.SUPABASE_URL
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY
  const authorization = event.headers.authorization
  if (!supabaseUrl || !serviceRole) return json(503, { status: 'failed', message: 'Checkout is not configured' })
  if (!authorization?.startsWith('Bearer ')) return json(401, { status: 'failed', message: 'Sign in is required' })

  let input: unknown
  try {
    input = JSON.parse(event.body || '{}')
  } catch {
    return json(400, { status: 'failed', message: 'Invalid order request' })
  }
  const parsed = OrderRequest.safeParse(input)
  if (!parsed.success) return json(400, { status: 'failed', message: 'Complete valid delivery and cart details are required' })
  const { customerName: name, customerPhone: phone, address, city, state, items } = parsed.data

  const token = authorization.slice('Bearer '.length)
  let user: { id?: string; email?: string }
  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: serviceRole, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    })
    if (!userResponse.ok) return json(401, { status: 'failed', message: 'Sign in is required' })
    user = await userResponse.json() as { id?: string; email?: string }
  } catch {
    return json(502, { status: 'failed', message: 'Could not verify the customer session' })
  }
  if (!user.id) return json(401, { status: 'failed', message: 'Sign in is required' })

  let rpcResponse: Response
  try {
    rpcResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/create_customer_order`, {
      method: 'POST',
      headers: {
        apikey: serviceRole,
        Authorization: `Bearer ${serviceRole}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_customer_id: user.id,
        p_customer_name: name,
        p_customer_phone: phone,
        p_address: address,
        p_city: city,
        p_state: state,
        p_items: items,
      }),
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    return json(502, { status: 'failed', message: 'Could not confirm the order. Check My Orders before retrying.' })
  }

  let order: {
    reference: string
    payment_reference: string
    subtotal: number
    delivery_fee: number
    total: number
    items: Array<{ name: string; quantity: number }>
  }
  try {
    if (!rpcResponse.ok) {
      console.error('Order creation failed', rpcResponse.status)
      return json(400, { status: 'failed', message: 'The order could not be created. Check product availability and try again.' })
    }
    order = await rpcResponse.json() as typeof order
  } catch {
    return json(502, { status: 'failed', message: 'The order could not be confirmed. Check My Orders before retrying.' })
  }

  if (!order.reference || !order.payment_reference || !Number.isFinite(order.total)) {
    console.error('Order creation returned an invalid response')
    return json(502, { status: 'failed', message: 'The order could not be confirmed' })
  }

  const summary = `${(order.items || []).map((item) => `${item.quantity} × ${item.name}`).join(', ')}. Total: NGN ${order.total.toLocaleString('en-NG')}.`
  const notifications = await sendOrderNotifications({
    customerName: name,
    customerEmail: user.email,
    customerPhone: phone,
    orderReference: order.reference,
    summary,
  })
  return json(200, {
    status: 'success',
    reference: order.reference,
    paymentReference: order.payment_reference,
    subtotal: order.subtotal,
    deliveryFee: order.delivery_fee,
    total: order.total,
    notifications,
  })
}
