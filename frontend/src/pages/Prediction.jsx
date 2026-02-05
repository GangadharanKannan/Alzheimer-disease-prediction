import { useState } from 'react'
import { useDropzone } from 'react-dropzone'
import api from '../services/api'

const Prediction = () => {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [prediction, setPrediction] = useState(null)
  const [error, setError] = useState('')
  const [heatmapUrl, setHeatmapUrl] = useState(null)

  const onDrop = (acceptedFiles) => {
    const selectedFile = acceptedFiles[0]
    setFile(selectedFile)
    setError('')
    setPrediction(null)
    setHeatmapUrl(null)

    // Create preview
    const reader = new FileReader()
    reader.onload = () => {
      setPreview(reader.result)
    }
    reader.readAsDataURL(selectedFile)
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.gif']
    },
    maxFiles: 1
  })

  const handlePredict = async () => {
    if (!file) {
      setError('Please select an image first')
      return
    }

    setLoading(true)
    setError('')

    const formData = new FormData()
    formData.append('image', file)

    try {
      const response = await api.post('/predictions/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      const pred = response.data.prediction
      setPrediction(pred)
      
      // Load heatmap if available
      if (pred.heatmap_url) {
        // Use full URL if it starts with /api, otherwise construct it
        const baseUrl = import.meta.env.VITE_API_URL || ''
        const heatmapUrl = pred.heatmap_url.startsWith('/api') 
          ? `${window.location.origin}${pred.heatmap_url}`
          : `${baseUrl}${pred.heatmap_url}`
        setHeatmapUrl(heatmapUrl)
      }
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.response?.data?.details || 'Prediction failed'
      setError(errorMessage)
      console.error('Prediction error:', err.response?.data)
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadReport = async () => {
    if (!prediction) return

    try {
      const response = await api.get(`/predictions/report/${prediction.id}`, {
        responseType: 'blob'
      })

      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `alzheimer-report-${prediction.id}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (err) {
      setError('Failed to download report')
    }
  }

  const getStageColor = (stage) => {
    const colors = {
      'Non Demented': 'bg-green-100 text-green-800',
      'Very Mild Demented': 'bg-yellow-100 text-yellow-800',
      'Mild Demented': 'bg-orange-100 text-orange-800',
      'Moderate Demented': 'bg-red-100 text-red-800'
    }
    return colors[stage] || 'bg-gray-100 text-gray-800'
  }

  return (
    <div className="px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">MRI Scan Prediction</h1>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Upload Section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Upload MRI Scan</h2>
          
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-primary-400'
            }`}
          >
            <input {...getInputProps()} />
            {preview ? (
              <div className="space-y-4">
                <img
                  src={preview}
                  alt="Preview"
                  className="max-w-full h-auto max-h-64 mx-auto rounded"
                />
                <p className="text-sm text-gray-600">{file.name}</p>
              </div>
            ) : (
              <div>
                <svg
                  className="mx-auto h-12 w-12 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  />
                </svg>
                <p className="mt-2 text-sm text-gray-600">
                  {isDragActive
                    ? 'Drop the image here'
                    : 'Drag and drop an image here, or click to select'}
                </p>
              </div>
            )}
          </div>

          <button
            onClick={handlePredict}
            disabled={!file || loading}
            className="mt-4 w-full bg-primary-600 text-white py-2 px-4 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Processing...' : 'Predict'}
          </button>
        </div>

        {/* Results Section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Prediction Results</h2>

          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {prediction ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Alzheimer Stage
                </label>
                <span
                  className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${getStageColor(
                    prediction.prediction_label
                  )}`}
                >
                  {prediction.prediction_label}
                </span>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confidence
                </label>
                <div className="flex items-center">
                  <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                    <div
                      className="bg-primary-600 h-2 rounded-full"
                      style={{ width: `${prediction.confidence * 100}%` }}
                    ></div>
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    {(prediction.confidence * 100).toFixed(2)}%
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estimated Brain Age
                </label>
                <p className="text-lg font-semibold text-gray-900">
                  {prediction.brain_age} years
                </p>
              </div>

              {heatmapUrl && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Heatmap Visualization
                  </label>
                  <img
                    src={heatmapUrl}
                    alt="Heatmap"
                    className="w-full h-auto rounded border border-gray-300"
                  />
                </div>
              )}

              <button
                onClick={handleDownloadReport}
                className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700"
              >
                Download PDF Report
              </button>
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">
              Upload an image and click Predict to see results
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default Prediction

