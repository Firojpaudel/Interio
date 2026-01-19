import "@/styles/globals.css"
import { LLMSettings } from "@/options/LLMSettings"

function Options() {
  return (
    <div className="min-h-screen bg-[var(--bg-secondary)]">
      <div className="max-w-lg mx-auto py-8 px-4">
        <div className="card-elevated overflow-hidden">
          <LLMSettings />
        </div>
      </div>
    </div>
  )
}

export default Options
