import { z } from 'zod'

const ReviewRequest = z.object({
  paymentId: z.string().uuid(),
  decision: z.enum(['paid', 'rejected']),
  reason: z.string().trim().max(1000).optional(),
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
  if (!supabaseUrl || !serviceRole || !authorization?.startsWith('Bearer ')) {
    return json(503, { status: 'failed', message: 'Server configuration unavailable' })
  }

  const token = authorization.slice('Bearer '.length)
  let userResponse: Response
  try {
    userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: serviceRole, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    })
  } catch {
    return json(502, { status: 'failed', message: 'Administrator access could not be verified' })
  }
  if (!userResponse.ok) return json(401, { status: 'failed', message: 'Unauthorized' })
  const user = await userResponse.json() as { id?: string }
  if (!user.id) return json(401, { status: 'failed', message: 'Unauthorized' })

  let profileResponse: Response
  try {
    profileResponse = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role`, {
      headers: { apikey: serviceRole, Authorization: `Bearer ${serviceRole}` },
      signal: AbortSignal.timeout(8_000),
    })
  } catch {
    return json(502, { status: 'failed', message: 'Administrator access could not be verified' })
  }
  if (!profileResponse.ok) return json(401, { status: 'failed', message: 'Unauthorized' })
  const profiles = await profileResponse.json() as Array<{ role?: string }>
  if (profiles[0]?.role !== 'administrator') return json(403, { status: 'failed', message: 'Administrator access required' })

  let input: unknown
  try {
    input = JSON.parse(event.body || '{}')
  } catch {
    return json(400, { status: 'failed', message: 'Invalid request' })
  }
  const parsed = ReviewRequest.safeParse(input)
  if (!parsed.success) return json(400, { status: 'failed', message: 'Payment ID and valid decision are required' })
  const body = parsed.data
  if (body.decision === 'rejected' && !body.reason?.trim()) {
    return json(400, { status: 'failed', message: 'A rejection reason is required' })
  }

  let rpcResponse: Response
  try {
    rpcResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/review_manual_payment`, {
      method: 'POST',
      headers: {
        apikey: serviceRole,
        Authorization: `Bearer ${serviceRole}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_payment_id: body.paymentId,
        p_decision: body.decision,
        p_reason: body.reason?.trim() || null,
        p_reviewer_id: user.id,
      }),
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    return json(502, { status: 'failed', message: 'Payment review could not be completed' })
  }
  if (!rpcResponse.ok) {
    console.error('Manual payment review failed', rpcResponse.status)
    return json(400, { status: 'failed', message: 'Payment review could not be completed' })
  }
  return json(200, { status: 'success', message: body.decision === 'paid' ? 'Payment verified' : 'Payment rejected' })
}
