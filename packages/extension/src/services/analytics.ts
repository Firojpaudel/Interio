export async function trackProductView(productId: string) {
  await fetch("http://localhost:8000/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event_type: "view", product_id: productId })
  })
}
