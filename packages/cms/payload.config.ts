import { buildConfig } from "payload/config"

export default buildConfig({
  serverURL: "http://localhost:3001",
  collections: [
    {
      slug: "products",
      fields: [
        { name: "name", type: "text", required: true },
        { name: "description", type: "textarea" },
        { name: "price", type: "number", required: true },
        { name: "category", type: "text" },
        { name: "style_tags", type: "array", fields: [{ name: "value", type: "text" }] },
        { name: "colors", type: "array", fields: [{ name: "value", type: "text" }] },
        { name: "image_url", type: "text" },
        { name: "in_stock", type: "checkbox", defaultValue: true }
      ]
    }
  ],
  typescript: {
    outputFile: "payload-types.ts"
  }
})
