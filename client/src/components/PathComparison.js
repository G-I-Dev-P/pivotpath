import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend
} from 'recharts';

const COLORS = ['#6366f1', '#06b6d4', '#10b981'];

function PathComparison({ paths }) {
  // Salary comparison data
  const salaryData = paths.map((path, i) => ({
    name: path.title.length > 20 ? path.title.substring(0, 20) + '...' : path.title,
    min: path.salaryRange?.min || 0,
    max: path.salaryRange?.max || 0,
    fill: COLORS[i],
  }));

  // Radar data for comparing paths across dimensions
  const radarData = [
    {
      metric: 'Match Score',
      ...paths.reduce((acc, p, i) => ({ ...acc, [`path${i}`]: p.matchScore }), {}),
    },
    {
      metric: 'Job Safety',
      ...paths.reduce((acc, p, i) => ({ ...acc, [`path${i}`]: 100 - p.automationRisk }), {}),
    },
    {
      metric: 'Salary',
      ...paths.reduce((acc, p, i) => ({
        ...acc,
        [`path${i}`]: Math.min(100, Math.round(((p.salaryRange?.max || 50000) / 150000) * 100)),
      }), {}),
    },
    {
      metric: 'Speed',
      ...paths.reduce((acc, p, i) => ({
        ...acc,
        [`path${i}`]: Math.max(10, 100 - (p.timelineMonths || 6) * 5),
      }), {}),
    },
    {
      metric: 'Demand',
      ...paths.reduce((acc, p, i) => ({
        ...acc,
        [`path${i}`]: p.demandTrend === 'growing' ? 90 : p.demandTrend === 'stable' ? 60 : 30,
      }), {}),
    },
  ];

  // Risk vs Timeline scatter data
  const comparisonData = paths.map((path, i) => ({
    name: path.title.length > 18 ? path.title.substring(0, 18) + '...' : path.title,
    'Automation Risk': path.automationRisk,
    'Timeline (months)': path.timelineMonths,
    'Match Score': path.matchScore,
    fill: COLORS[i],
  }));

  const tooltipStyle = {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '8px',
    color: '#f1f5f9',
    fontSize: '13px',
  };

  return (
    <div className="chart-section">
      <h2>Path Comparison</h2>
      <div className="charts-grid">
        {/* Radar Chart */}
        <div className="chart-card">
          <h3>Overall Comparison</h3>
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#334155" />
              <PolarAngleAxis dataKey="metric" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
              {paths.map((path, i) => (
                <Radar
                  key={i}
                  name={path.title.length > 20 ? path.title.substring(0, 20) + '...' : path.title}
                  dataKey={`path${i}`}
                  stroke={COLORS[i]}
                  fill={COLORS[i]}
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              ))}
              <Legend
                wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }}
              />
              <Tooltip contentStyle={tooltipStyle} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Salary Range Bar Chart */}
        <div className="chart-card">
          <h3>Salary Range Comparison</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={salaryData} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis
                type="number"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                tickFormatter={(v) => `$${v / 1000}k`}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                width={120}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value) => [`$${(value / 1000).toFixed(0)}k`, '']}
              />
              <Bar dataKey="min" name="Min Salary" fill="#6366f1" radius={[0, 4, 4, 0]} />
              <Bar dataKey="max" name="Max Salary" fill="#06b6d4" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Risk & Timeline Comparison */}
        <div className="chart-card" style={{ gridColumn: 'span 2' }}>
          <h3>Risk, Timeline & Match Score</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={comparisonData} margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="Match Score" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Automation Risk" fill="#ef4444" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Timeline (months)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export default PathComparison;
