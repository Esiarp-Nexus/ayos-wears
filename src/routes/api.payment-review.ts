import { createFileRoute } from '@tanstack/react-router'
import { handler } from '../../netlify/functions/payment-review'
import { adaptNetlifyFunction } from '@/lib/server/netlify-function-adapter'

const handleRequest = adaptNetlifyFunction(handler)

export const Route = createFileRoute('/api/payment-review')({
  server: {
    handlers: {
      ANY: handleRequest,
    },
  },
})
