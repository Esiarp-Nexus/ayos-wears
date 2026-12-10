import { z } from 'zod'

const ProofRequest = z.object({
  paymentId: z.string().uuid(),
  proofId: z.string().uuid(),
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
  if (!supabaseUrl || !serviceRole) return json(503, { status: 'failed', message: 'Payment proof service is not configured' })
  if (!authorization?.startsWith('Bearer ')) return json(401, { status: 'failed', message: 'Sign in is required' })

  let input: unknown
  try {
    input = JSON.parse(event.body || '{}')
  } catch {
    return json(400, { status: 'failed', message: 'Invalid request' })
  }
  const parsed = ProofRequest.safeParse(input)
  if (!parsed.success) return json(400, { status: 'failed', message: 'Payment and proof are required' })
  const body = parsed.data

  const token = authorization.slice('Bearer '.length)
  let user: { id?: string }
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: serviceRole, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return json(401, { status: 'failed', message: 'Sign in is required' })
    user = await response.json() as { id?: string }
  } catch {
    return json(502, { status: 'failed', message: 'Could not verify the customer session' })
  }
  if (!user.id) return json(401, { status: 'failed', message: 'Sign in is required' })

  let response: Response
  try {
    response = await fetch(`${supabaseUrl}/rest/v1/rpc/submit_manual_payment_proof`, {
      method: 'POST',
      headers: {
        apikey: serviceRole,
        Authorization: `Bearer ${serviceRole}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_customer_id: user.id,
        p_payment_id: body.paymentId,
        p_proof_id: body.proofId,
      }),
      signal: AbortSignal.timeout(8_000),
    })
  } catch {
    return json(502, { status: 'failed', message: 'Payment proof could not be submitted' })
  }
  if (!response.ok) {
    console.error('Payment proof status update failed', response.status)
    return json(400, { status: 'failed', message: 'Payment proof could not be submitted' })
  }
  return json(200, { status: 'submitted', message: 'Payment proof submitted for administrator review' })
}
