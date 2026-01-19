import { useState } from "react"
import { ProductCard } from "@/components/ProductCard"
import { ImageUpload } from "@/components/ImageUpload"
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider"
import { ARPlayground } from "@/components/ARPlayground"
import { useProducts } from "@/hooks/useProducts"
import { Sparkles, PenTool, Layout, Loader2 } from "lucide-react"

type AnalysisResult = {
  analysis: {
    style: string
    colors: string[]
    layout_suggestions: string
  }
  visualization_url?: string
  recommended_products: any[]
}

type SketchResult = {
  original_sketch_received: boolean
  generated_image_url: string
  prompt_used: string
}

export function ProductGrid() {
  const { data: defaultProducts = [], isLoading } = useProducts()
  
  // State
  const [mode, setMode] = useState<"analysis" | "ar" | "sketch">("analysis")
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [sketchResult, setSketchResult] = useState<SketchResult | null>(null)
  
  const [originalImage, setOriginalImage] = useState<string | null>(null)
  const [prompt, setPrompt] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)

  const products = analysisResult ? analysisResult.recommended_products : defaultProducts

  // Handlers
  const handleAnalysis = (data: AnalysisResult, imagePreview: string) => {
      setAnalysisResult(data);
      setOriginalImage(imagePreview);
  }

  const handleSketchUpload = async (file: File) => {
    const objectUrl = URL.createObjectURL(file)
    setOriginalImage(objectUrl)
    setIsProcessing(true)

    try {
        const formData = new FormData()
        formData.append("file", file)
        formData.append("prompt", prompt || "Modern interior design")
        
        const res = await fetch("http://127.0.0.1:8000/api/generate-from-sketch", {
            method: "POST",
            body: formData
        })
        const data = await res.json()
        setSketchResult(data)
    } catch (e) {
        console.error(e)
        // Fallback or error handling
    } finally {
        setIsProcessing(false)
    }
  }

  // Render
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 p-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="aspect-square bg-gray-200 animate-pulse rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] overflow-y-auto">
      {/* Mode Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] p-2 gap-2 sticky top-0 glass z-50">
         <button 
           onClick={() => setMode("analysis")}
           className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-full transition-all ${
             mode === "analysis" 
               ? "bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-sm ring-1 ring-black/5" 
               : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]/50"
           }`}
         >
           <Layout className="w-4 h-4" /> Design
         </button>
         <button 
           onClick={() => setMode("ar")}
           className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-full transition-all ${
             mode === "ar" 
               ? "bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-sm ring-1 ring-black/5" 
               : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]/50"
           }`}
         >
           <Sparkles className="w-4 h-4" /> AR Tool
         </button>
         <button 
           onClick={() => setMode("sketch")}
           className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-full transition-all ${
             mode === "sketch" 
               ? "bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-sm ring-1 ring-black/5" 
               : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]/50"
           }`}
         >
           <PenTool className="w-4 h-4" /> Sketch
         </button>
      </div>

      <div className="p-5 space-y-8 pb-24">
        
        {/* SKETCH MODE */}
        {mode === "sketch" && (
            <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[var(--accent-subtle)] text-[var(--accent)] text-sm font-medium">
                    Upload a rough sketch and see it rendered as a real room.
                </div>
                {!sketchResult ? (
                    <div className="space-y-4">
                         <input 
                            placeholder="Describe the style (e.g. Minimalist Bedroom)..." 
                            className="w-full p-3.5 rounded-2xl bg-[var(--bg-secondary)] border-none text-[var(--text-primary)] placeholder:[var(--text-tertiary)] outline-none focus:ring-2 ring-[var(--accent)] transition-all"
                            value={prompt}
                            onChange={e => setPrompt(e.target.value)}
                         />
                         
                         {isProcessing ? (
                             <div className="h-56 rounded-3xl bg-[var(--bg-secondary)] flex flex-col items-center justify-center text-[var(--text-secondary)] gap-4 border border-[var(--border-subtle)]">
                                 <Loader2 className="w-8 h-8 animate-spin text-[var(--accent)]" />
                                 <span className="text-sm font-medium">Rendering your sketch...</span>
                             </div>
                         ) : (
                             <div className="relative group">
                                <input 
                                    type="file" 
                                    accept="image/*" 
                                    className="hidden" 
                                    id="sketch-upload" 
                                    onChange={(e) => e.target.files && handleSketchUpload(e.target.files[0])}
                                />
                                <label 
                                    htmlFor="sketch-upload"
                                    className="flex flex-col items-center justify-center h-56 rounded-3xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] hover:bg-[var(--accent-subtle)]/10 cursor-pointer transition-all gap-3"
                                >
                                    <div className="w-12 h-12 rounded-full bg-[var(--bg-secondary)] flex items-center justify-center group-hover:scale-110 transition-transform">
                                      <PenTool className="w-6 h-6 text-[var(--text-secondary)] group-hover:text-[var(--accent)]" />
                                    </div>
                                    <span className="text-sm font-medium text-[var(--text-secondary)]">Click to upload sketch</span>
                                </label>
                             </div>
                         )}
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div className="rounded-3xl overflow-hidden shadow-lg border border-[var(--border-subtle)]">
                          <BeforeAfterSlider 
                              beforeImage={originalImage || ""}
                              afterImage={sketchResult.generated_image_url}
                          />
                        </div>
                        <button 
                            onClick={() => { setSketchResult(null); setOriginalImage(null); }}
                            className="w-full py-3 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-elevated)] transition-all"
                        >
                            Start New Sketch
                        </button>
                    </div>
                )}
            </div>
        )}

        {/* AR / ANALYSIS MODE */}
        {(mode === "analysis" || mode === "ar") && (
            <>
                {!originalImage ? (
                <ImageUpload onAnalyze={(data, preview) => handleAnalysis(data, preview)} />
                ) : (
                <div className="space-y-6">
                    <div className="flex justify-between items-center px-1">
                        <h3 className="font-semibold text-[var(--text-primary)]">
                            {mode === "analysis" ? "Style Analysis" : "AR Playground"}
                        </h3>
                        <button 
                            onClick={() => { setOriginalImage(null); setAnalysisResult(null); }}
                            className="text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                            Upload New
                        </button>
                    </div>
                    
                    {mode === "ar" ? (
                        <div className="rounded-3xl overflow-hidden shadow-lg border border-[var(--border-subtle)]">
                          <ARPlayground roomImage={originalImage} products={products} />
                        </div>
                    ) : (
                        <>
                            {analysisResult?.visualization_url ? (
                                <div className="rounded-3xl overflow-hidden shadow-lg border border-[var(--border-subtle)] relative">
                                    <BeforeAfterSlider 
                                        beforeImage={originalImage}
                                        afterImage={analysisResult.visualization_url === "original" ? originalImage : analysisResult.visualization_url}
                                    />
                                    <div className="absolute top-4 left-4 px-3 py-1 bg-black/50 backdrop-blur-md rounded-full text-xs font-medium text-white border border-white/10">
                                      Original vs AI Vision
                                    </div>
                                    {analysisResult.visualization_url === "original" && (
                                        <div className="absolute bottom-4 left-0 right-0 text-center text-[10px] text-white/70 bg-black/30 backdrop-blur-sm py-1">
                                            (Demo: Generative update disabled to preserve room geometry)
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="aspect-video bg-[var(--bg-secondary)] rounded-3xl flex items-center justify-center overflow-hidden border border-[var(--border-subtle)]">
                                    <img src={originalImage} className="w-full h-full object-cover" />
                                </div>
                            )}
                            
                            {analysisResult && (
                            <div className="p-5 bg-[var(--bg-secondary)] rounded-3xl border border-[var(--border-subtle)] space-y-3">
                                <div className="flex items-center gap-2 mb-1">
                                  <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                                  <h3 className="font-semibold text-[var(--text-primary)]">
                                    {analysisResult.analysis.style} Detected
                                  </h3>
                                </div>
                                
                                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                                  {analysisResult.analysis.layout_suggestions}
                                </p>
                                
                                <div className="pt-2">
                                  <p className="text-xs font-medium text-[var(--text-tertiary)] mb-2 uppercase tracking-wide">Palette</p>
                                  <div className="flex gap-2">
                                    {analysisResult.analysis.colors.map((color: string) => (
                                        <div key={color} className="w-8 h-8 rounded-full border border-[var(--border-strong)] shadow-sm transition-transform hover:scale-110" style={{ backgroundColor: color }} />
                                    ))}
                                  </div>
                                </div>
                            </div>
                            )}
                        </>
                    )}
                </div>
                )}
            </>
        )}

        {/* PRODUCTS */}
        <section>
            <h2 className="text-lg font-bold text-[var(--text-primary)] mb-4 px-1">
            {analysisResult ? "Curated For You" : "Trending Now"}
            </h2>
            
            {products.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-[var(--text-tertiary)] gap-2">
              <Sparkles className="w-8 h-8 opacity-20" />
              <p>No matching products found.</p>
            </div>
            ) : (
            <div className="grid grid-cols-2 gap-4">
                {products.length > 0 && products.map((product: any) => (
                <ProductCard 
                    key={product.id} 
                    product={product} 
                    onLike={() => {}} 
                    onAddToCart={() => {
                        if (product.purchase_url) window.open(product.purchase_url, '_blank')
                    }} 
                />
                ))}
            </div>
            )}
        </section>
      </div>
    </div>
  )
}
