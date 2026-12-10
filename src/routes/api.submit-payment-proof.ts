import { createFileRoute } from '@tanstack/react-router'
import { handler } from '../../netlify/functions/submit-payment-proof'
import { adaptNetlifyFunction } from '@/lib/server/netlify-function-adapter'

const handleRequest = adaptNetlifyFunction(handler)

export const Route = createFileRoute('/api/submit-payment-proof')({
  server: {
    handlers: {
      ANY: handleRequest,
    },
  },
})
