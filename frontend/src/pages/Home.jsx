import { Link } from 'react-router-dom'

const Home = () => {
  return (
    <div className="px-4 py-8">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Alzheimer Disease Prediction System
        </h1>
        <p className="text-xl text-gray-600">
          Upload your MRI scan to get AI-powered predictions and insights
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {/* Prediction Card */}
        <Link
          to="/prediction"
          className="block bg-white rounded-lg shadow-md hover:shadow-xl transition-shadow p-8 border-2 border-transparent hover:border-primary-500"
        >
          <div className="text-center">
            <div className="mb-4">
              <svg
                className="mx-auto h-16 w-16 text-primary-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Upload MRI Scan
            </h2>
            <p className="text-gray-600">
              Upload your MRI scan image to get an AI-powered prediction of Alzheimer's disease stage
            </p>
          </div>
        </Link>

        {/* History Card */}
        <Link
          to="/history"
          className="block bg-white rounded-lg shadow-md hover:shadow-xl transition-shadow p-8 border-2 border-transparent hover:border-primary-500"
        >
          <div className="text-center">
            <div className="mb-4">
              <svg
                className="mx-auto h-16 w-16 text-primary-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              View History
            </h2>
            <p className="text-gray-600">
              View your prediction history and track changes over time with interactive charts
            </p>
          </div>
        </Link>
      </div>
    </div>
  )
}

export default Home




