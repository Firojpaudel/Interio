import { useQuery } from "@tanstack/react-query"

import { fetchProducts } from "@/services/products"

export function useProducts(filters: Record<string, any> = {}) {
  return useQuery({
    queryKey: ["products", filters],
    queryFn: () => fetchProducts(filters),
    staleTime: 5 * 60 * 1000,
    cacheTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false
  })
}
