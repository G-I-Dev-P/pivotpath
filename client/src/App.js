import React, { useState } from 'react';
import LandingPage from './pages/LandingPage';
import AssessmentForm from './pages/AssessmentForm';
import ResultsDashboard from './pages/ResultsDashboard';
import './App.css';

function App() {
  const [currentPage, setCurrentPage] = useState('landing');
  const [results, setResults] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleStartAssessment = () => {
    setCurrentPage('assessment');
  };

  const handleSubmitAssessment = async (formData) => {
    setLoading(true);
    setError(null);
    setUserProfile(formData);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error('Failed to analyze profile');

      const data = await response.json();
      setResults(data);
      setCurrentPage('results');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (currentPage === 'results') setCurrentPage('assessment');
    else if (currentPage === 'assessment') setCurrentPage('landing');
  };

  return (
    <div className="app">
      {currentPage === 'landing' && (
        <LandingPage onStart={handleStartAssessment} />
      )}
      {currentPage === 'assessment' && (
        <AssessmentForm
          onSubmit={handleSubmitAssessment}
          onBack={handleBack}
          loading={loading}
          error={error}
        />
      )}
      {currentPage === 'results' && results && (
        <ResultsDashboard
          results={results}
          userProfile={userProfile}
          onBack={handleBack}
        />
      )}
    </div>
  );
}

export default App;
