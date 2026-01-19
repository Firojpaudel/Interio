import { motion } from "framer-motion"
import { Heart, ShoppingCart, ExternalLink } from "lucide-react"
import { useState } from "react"

type Props = {
  product: any
  onLike: (id: string, liked: boolean) => void
  onAddToCart: (product: any) => void
}

export function ProductCard({ product, onLike, onAddToCart }: Props) {
  const [isLiked, setIsLiked] = useState(false)

  return (
    <motion.div whileHover={{ y: -4, boxShadow: "0 20px 40px rgba(0,0,0,0.1)" }} className="group relative bg-[var(--bg-elevated)] rounded-3xl overflow-hidden border border-[var(--border-subtle)]">
      <div className="aspect-square overflow-hidden bg-[var(--bg-secondary)]">
        <img src={product.image_url} alt={product.name} className="w-full h-full object-cover transition-transform group-hover:scale-110" />
      </div>

      <div className="absolute top-2 right-2 flex gap-2">
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            setIsLiked(!isLiked)
            onLike(product.id, !isLiked)
          }}
          className="p-2 rounded-full glass-strong shadow-lg hover:bg-[var(--bg-primary)] transition-colors"
        >
          <Heart className={`w-4 h-4 ${isLiked ? "fill-[var(--error)] text-[var(--error)]" : "text-[var(--text-secondary)]"}`} />
        </motion.button>
      </div>

      <div className="p-4">
        <h3 className="font-semibold text-[var(--text-primary)] truncate">{product.name}</h3>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-lg font-bold text-[var(--accent)]">${product.price}</span>
          {product.original_price && <span className="text-sm text-[var(--text-tertiary)] line-through">${product.original_price}</span>}
        </div>
        <div className="flex flex-wrap gap-1 mt-2">
          {(product.style_tags || []).slice(0, 3).map((tag: string) => (
            <span key={tag} className="px-2 py-1 text-xs bg-[var(--bg-secondary)] rounded-full text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              {tag}
            </span>
          ))}
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={() => onAddToCart(product)} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent)] text-white font-medium rounded-2xl hover:bg-[var(--accent-hover)] transition-colors shadow-sm">
            <ShoppingCart className="w-4 h-4" />
            Add
          </button>
          <button className="p-2 border border-[var(--border-strong)] rounded-xl hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] transition-colors">
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  )
}
