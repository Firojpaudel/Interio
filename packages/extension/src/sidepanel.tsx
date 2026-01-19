import "@/styles/globals.css"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { ProductGrid } from "@/sidepanel/ProductGrid"

const queryClient = new QueryClient()

function Sidepanel() {
  return (
    <QueryClientProvider client={queryClient}>
      <ProductGrid />
    </QueryClientProvider>
  )
}

export default Sidepanel
