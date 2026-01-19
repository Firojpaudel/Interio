export async function fetchProducts(filters: Record<string, any>) {
  const query = new URLSearchParams(filters as Record<string, string>).toString()
  const res = await fetch(`http://localhost:8000/api/products?${query}`)
  if (!res.ok) throw new Error("Failed to fetch products")
  return res.json()
}
