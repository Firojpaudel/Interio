import { Loader2, Upload } from "lucide-react"
import { useState } from "react"

type Props = {
  onAnalyze: (data: any, preview: string) => void
}

export function ImageUpload({ onAnalyze }: Props) {
  const [preview, setPreview] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)

  const handleFile = async (file: File) => {
    const objectUrl = URL.createObjectURL(file)
    setPreview(objectUrl)
    setAnalyzing(true)
    const formData = new FormData()
    formData.append("file", file)
    const response = await fetch("http://127.0.0.1:8000/api/analyze-room", {
      method: "POST",
      body: formData
    })
    const data = await response.json()
    onAnalyze(data, objectUrl)
    setAnalyzing(false)
  }

  return (
    <div className="relative">
      <input type="file" accept="image/*" onChange={(e) => e.target.files && handleFile(e.target.files[0])} className="hidden" id="room-upload" />
      <label
        htmlFor="room-upload"
        className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-purple-500 transition-colors"
      >
        {preview ? <img src={preview} className="w-full h-full object-cover rounded-xl" /> : (
          <>
            <Upload className="w-12 h-12 text-gray-400 mb-2" />
            <p className="text-sm text-gray-600">Upload room photo</p>
          </>
        )}
      </label>
      {analyzing && (
        <div className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-white animate-spin" />
        </div>
      )}
    </div>
  )
}
