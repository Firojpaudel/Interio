import { useRef, useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Move, X, ZoomIn, ZoomOut, RotateCw } from "lucide-react"

type Props = {
  roomImage: string
  products: any[]
}

type Sticker = {
  id: string
  image: string
  x: number
  y: number
  scale: number
  rotation: number
}

export function ARPlayground({ roomImage, products }: Props) {
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const addSticker = (product: any) => {
    setStickers((prev) => [
      ...prev,
      {
        id: Math.random().toString(36),
        image: product.image_url || "https://via.placeholder.com/150",
        x: 50, // Center relative percentages
        y: 50,
        scale: 1,
        rotation: 0,
      },
    ])
  }

  const updateSticker = (id: string, updates: Partial<Sticker>) => {
    setStickers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
    )
  }

  const deleteSticker = (id: string) => {
    setStickers((prev) => prev.filter((s) => s.id !== id))
    setSelectedSticker(null)
  }

  return (
    <div className="flex flex-col h-full space-y-4">
      <div 
        ref={containerRef}
        className="relative w-full aspect-video bg-gray-100 rounded-xl overflow-hidden shadow-inner border border-gray-200"
      >
        {/* Background Room */}
        <img
          src={roomImage}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          alt="Room"
        />

        {/* Stickers */}
        {stickers.map((sticker) => (
          <motion.div
            key={sticker.id}
            drag
            dragMomentum={false}
            dragConstraints={containerRef}
            onClick={() => setSelectedSticker(sticker.id)}
            style={{
              x: 0, // Let Framer Motion handle drag x/y 
              y: 0,
              scale: sticker.scale,
              rotate: sticker.rotation,
              position: "absolute",
              left: `${sticker.x}%`,
              top: `${sticker.y}%`,
              touchAction: "none"
            }}
            className={`cursor-grab active:cursor-grabbing ${
              selectedSticker === sticker.id ? "ring-2 ring-purple-500 rounded-lg" : ""
            }`}
          >
            <div className="relative group">
              <img
                src={sticker.image}
                className="w-32 h-auto object-contain pointer-events-none drop-shadow-2xl mix-blend-multiply opacity-95"
                alt="Product"
              />
              {selectedSticker === sticker.id && (
                <div className="absolute -top-12 left-1/2 -translate-x-1/2 flex gap-2 bg-black/80 rounded-full px-3 py-2 backdrop-blur-md shadow-xl z-10">
                  <button 
                     onClick={(e) => { e.stopPropagation(); updateSticker(sticker.id, { scale: Math.max(0.2, sticker.scale - 0.1) }) }}
                     className="p-1.5 text-white hover:text-purple-300 hover:bg-white/10 rounded-full transition-colors"
                     title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button 
                     onClick={(e) => { e.stopPropagation(); updateSticker(sticker.id, { scale: sticker.scale + 0.1 }) }}
                     className="p-1.5 text-white hover:text-purple-300 hover:bg-white/10 rounded-full transition-colors"
                     title="Zoom In"
                  >
                     <ZoomIn className="w-4 h-4" />
                  </button>
                  <div className="w-px h-6 bg-white/20 self-center mx-1"></div>
                  <button 
                     onClick={(e) => { e.stopPropagation(); updateSticker(sticker.id, { rotation: sticker.rotation + 45 }) }}
                     className="p-1.5 text-white hover:text-purple-300 hover:bg-white/10 rounded-full transition-colors"
                     title="Rotate"
                  >
                     <RotateCw className="w-4 h-4" />
                  </button>
                  <button 
                     onClick={(e) => { e.stopPropagation(); deleteSticker(sticker.id) }}
                     className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-full transition-colors"
                     title="Remove"
                  >
                     <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        ))}
        
        {stickers.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <p className="bg-black/50 text-white px-3 py-1 rounded-full text-sm backdrop-blur">
                    Tap a product below to place it
                </p>
            </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-gray-700 text-sm">Tap to Place</h3>
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
            {products.map((p) => (
                <button 
                    key={p.id}
                    onClick={() => addSticker(p)}
                    className="flex-shrink-0 w-20 h-20 border rounded-lg overflow-hidden relative group hover:border-purple-500 transition-colors"
                >
                    <img src={p.image_url} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 flex items-center justify-center transition-colors">
                        <Move className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 drop-shadow-lg" />
                    </div>
                </button>
            ))}
        </div>
      </div>
    </div>
  )
}