import React, { useState } from 'react';
import { 
  ShieldAlert, 
  Scale, 
  Search, 
  Users, 
  FileText, 
  AlertTriangle, 
  GitMerge, 
  CheckCircle,
  Briefcase,
  FileDigit,
  Crosshair,
  Sparkles,
  Loader2,
  Activity,
  Upload,
  Plus
} from 'lucide-react';

// --- YOUR ACTUAL UPLOADED CASE DATA ---
const INITIAL_CASES = [
  { id: '1041305', title: 'The People vs. Tamy Annie Alexander', jurisdiction: 'Sonoma County', status: 'Active', judge: 'Unknown' },
  { id: 'SW-2024', title: 'Search Warrant: Michael Stromberg', jurisdiction: 'Sonoma County', status: 'Executed', judge: 'Magistrate' },
  { id: 'INC-DB', title: 'Sheriff Incident Tracking DB', jurisdiction: 'Windsor PD', status: 'Data Export', judge: 'N/A' }
];

const INITIAL_ENTITIES = [
  { id: 'E-001', name: 'Det. Timothy Gooler', role: 'Detective', barNumber: 'Sonoma Sheriff', isOfficerOfCourt: true },
  { id: 'E-002', name: 'Tami Alexander', role: 'Defendant', isOfficerOfCourt: false },
  { id: 'E-003', name: 'Michael Stromberg', role: 'Target', isOfficerOfCourt: false },
  { id: 'E-004', name: 'Windsor PD / Dispatch System', role: 'System Data', isOfficerOfCourt: true }
];

const INITIAL_EVIDENCE = [
  { id: 'DOC-101', caseId: '1041305', type: 'Arrest Report', submittedById: 'E-001', relatedEntityId: 'E-002', dateOfEvent: '2024-01-02', locationClaim: '7802 Country Meadow Way, Windsor, CA', summary: 'Arrest of Tami Alexander during warrant execution. Claims forced entry due to delay.', verified: true },
  { id: 'DOC-102', caseId: 'SW-2024', type: 'Sworn Affidavit', submittedById: 'E-001', relatedEntityId: 'E-003', dateOfEvent: '2023-12-31', locationClaim: '7802 Country Meadow Way, Windsor, CA', summary: 'Claims Stromberg resided at location based on Google GPS and cell tracking.', verified: false },
  { id: 'DOC-103', caseId: 'INC-DB', type: 'Incident DB Export', submittedById: 'E-004', relatedEntityId: 'E-002', dateOfEvent: '2024-01-02', locationClaim: 'Zip Code 31428 (Georgia)', summary: 'Database record showing geographic tracking anomaly. GPS maps to Windsor, but system logs out-of-state zip code 31428.', verified: true },
  { id: 'DOC-104', caseId: 'SW-2024', type: 'Police Narrative', submittedById: 'E-001', relatedEntityId: 'E-002', dateOfEvent: '2024-01-02', locationClaim: '7802 Country Meadow Way, Windsor, CA', summary: 'Claims bedroom door was unlocked, exposing children to contraband.', verified: false }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [evidenceDB, setEvidenceDB] = useState(INITIAL_EVIDENCE);
  const [anomalies, setAnomalies] = useState([]);
  const [hasRunAnalysis, setHasRunAnalysis] = useState(false);
  const [memos, setMemos] = useState({});
  const [isGeneratingMemo, setIsGeneratingMemo] = useState({});
  const [apiError, setApiError] = useState({});

  // --- NEW RECORD FORM STATE ---
  const [newRecord, setNewRecord] = useState({
    type: 'PACER Document', caseId: '1041305', submittedById: 'E-001', relatedEntityId: 'E-002', dateOfEvent: '', locationClaim: '', summary: ''
  });

  // --- CROSS-REFERENCE LOGIC ---
  const runAnalysis = () => {
    const detectedAnomalies = [];
    
    // Scan for Temporal/Spatial Contradictions & System Anomalies
    for (let i = 0; i < evidenceDB.length; i++) {
      for (let j = i + 1; j < evidenceDB.length; j++) {
        const ev1 = evidenceDB[i];
        const ev2 = evidenceDB[j];

        // Core logic: If dealing with the same entity on the same date, but the locations conflict (e.g. Windsor vs Georgia 31428)
        if (ev1.relatedEntityId === ev2.relatedEntityId && ev1.dateOfEvent === ev2.dateOfEvent && ev1.locationClaim !== ev2.locationClaim) {
          
          const entity = INITIAL_ENTITIES.find(e => e.id === ev1.relatedEntityId);
          const submitter1 = INITIAL_ENTITIES.find(e => e.id === ev1.submittedById);
          const submitter2 = INITIAL_ENTITIES.find(e => e.id === ev2.submittedById);

          const isOfficerInvolved = (submitter1?.isOfficerOfCourt || submitter2?.isOfficerOfCourt);
          const severity = isOfficerInvolved ? 'CRITICAL' : 'WARNING';
          
          detectedAnomalies.push({
            id: `ANOM-${Math.floor(Math.random() * 10000)}`,
            type: 'Data/Location Tampering Contradiction',
            severity: severity,
            entity: entity.name,
            date: ev1.dateOfEvent,
            description: `A critical geographic mismatch exists for ${entity.name} on ${ev1.dateOfEvent}. Official narrative claims ${ev1.locationClaim}, while system data logged ${ev2.locationClaim}.`,
            fraudOnCourtRisk: isOfficerInvolved,
            evidenceA: ev1,
            evidenceB: ev2,
            officerImplicated: isOfficerInvolved ? (submitter1?.isOfficerOfCourt ? submitter1.name : submitter2?.name) : null
          });
        }
      }
    }

    setAnomalies(detectedAnomalies);
    setHasRunAnalysis(true);
  };

  // --- GEMINI API INTEGRATION WITH EXPONENTIAL BACKOFF ---
  const fetchWithBackoff = async (prompt, maxRetries = 5) => {
    const apiKey = ""; // Environment provides this automatically
    const delays = [1000, 2000, 4000, 8000, 16000]; 

    for (let i = 0; i < maxRetries; i++) {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text;
      } catch (error) {
        if (i === maxRetries - 1) throw error; 
        await new Promise(resolve => setTimeout(resolve, delays[i])); 
      }
    }
  };

  const handleGenerateMemo = async (anomaly) => {
    setIsGeneratingMemo(prev => ({ ...prev, [anomaly.id]: true }));
    setApiError(prev => ({ ...prev, [anomaly.id]: null }));

    try {
      const prompt = `Act as an expert defense analyst. I have detected a potential "Fraud on the Court" or data tampering issue in a criminal case (The People vs Alexander).
      
      Evidence A: ${anomaly.evidenceA.type} submitted by ${getEntityName(anomaly.evidenceA.submittedById)}. Claims location was ${anomaly.evidenceA.locationClaim} on ${anomaly.evidenceA.dateOfEvent}. Summary: ${anomaly.evidenceA.summary}
      Evidence B: ${anomaly.evidenceB.type} submitted by ${getEntityName(anomaly.evidenceB.submittedById)}. Claims location was ${anomaly.evidenceB.locationClaim} on ${anomaly.evidenceB.dateOfEvent}. Summary: ${anomaly.evidenceB.summary}
      
      Write a concise, professional legal memo explaining why this geographic contradiction (especially regarding out-of-state zip codes or tampered database records) undermines the credibility of the search warrant and the arresting officer. Format with Markdown.`;

      const text = await fetchWithBackoff(prompt);
      setMemos(prev => ({ ...prev, [anomaly.id]: text }));

    } catch (error) {
      console.error("Failed to generate memo after retries", error);
      setApiError(prev => ({ ...prev, [anomaly.id]: "Unable to connect to AI Analysis server. Please try again." }));
    } finally {
      setIsGeneratingMemo(prev => ({ ...prev, [anomaly.id]: false }));
    }
  };

  const handleAddRecord = (e) => {
    e.preventDefault();
    const newEntry = {
      ...newRecord,
      id: `DOC-${Math.floor(Math.random() * 1000) + 200}`,
      verified: false
    };
    setEvidenceDB([...evidenceDB, newEntry]);
    setNewRecord({ type: 'PACER Document', caseId: '1041305', submittedById: 'E-001', relatedEntityId: 'E-002', dateOfEvent: '', locationClaim: '', summary: '' });
    alert("New evidence record added to the database!");
  };

  // --- HELPER COMPONENTS ---
  const StatCard = ({ title, value, icon: Icon, colorClass }) => (
    <div className="bg-slate-800 border border-slate-700 p-6 rounded-xl flex items-center shadow-lg">
      <div className={`p-4 rounded-full mr-4 ${colorClass} bg-opacity-10`}>
        <Icon className={`w-8 h-8 ${colorClass.replace('bg-', 'text-')}`} />
      </div>
      <div>
        <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">{title}</h3>
        <p className="text-3xl font-bold text-white">{value}</p>
      </div>
    </div>
  );

  const getEntityName = (id) => INITIAL_ENTITIES.find(e => e.id === id)?.name || id;
  const getCaseName = (id) => INITIAL_CASES.find(c => c.id === id)?.title || id;

  // --- VIEWS ---
  const renderDashboard = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white flex items-center">
        <Activity className="mr-3 text-blue-500" /> Investigation Overview
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard title="Active Cases" value={INITIAL_CASES.length} icon={Briefcase} colorClass="bg-blue-500 text-blue-500" />
        <StatCard title="Entities Tracked" value={INITIAL_ENTITIES.length} icon={Users} colorClass="bg-indigo-500 text-indigo-500" />
        <StatCard title="Documents Logged" value={evidenceDB.length} icon={FileText} colorClass="bg-emerald-500 text-emerald-500" />
        <StatCard title="Detected Flags" value={anomalies.length} icon={ShieldAlert} colorClass="bg-rose-500 text-rose-500" />
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 mt-8">
        <h3 className="text-lg font-semibold text-white mb-4">Quick Actions</h3>
        <div className="flex flex-wrap gap-4">
          <button 
            onClick={() => setActiveTab('analyzer')}
            className="bg-rose-600 hover:bg-rose-700 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center shadow-lg shadow-rose-900/20"
          >
            <Search className="mr-2 w-5 h-5" />
            Launch Fraud Analyzer
          </button>
          <button 
            onClick={() => setActiveTab('import')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center shadow-lg shadow-blue-900/20"
          >
            <Upload className="mr-2 w-5 h-5" />
            Add PACER / SEC Data
          </button>
        </div>
      </div>
    </div>
  );

  const renderDatabase = () => (
    <div className="space-y-8">
       <h2 className="text-2xl font-bold text-white flex items-center">
        <FileDigit className="mr-3 text-indigo-500" /> Master Records
      </h2>
      
      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-700 bg-slate-800/50 flex justify-between items-center">
          <h3 className="text-lg font-semibold text-white">Document & Evidence Registry</h3>
          <span className="text-xs bg-slate-700 text-slate-300 px-3 py-1 rounded-full">{evidenceDB.length} Records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-900/50 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-6 py-4">Doc ID</th>
                <th className="px-6 py-4">Case</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Subject</th>
                <th className="px-6 py-4">Date Claim</th>
                <th className="px-6 py-4">Location Claim</th>
                <th className="px-6 py-4">Submitted By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {evidenceDB.map(ev => (
                <tr key={ev.id} className="hover:bg-slate-700/30 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-slate-500">{ev.id}</td>
                  <td className="px-6 py-4 text-xs">{getCaseName(ev.caseId)}</td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center text-xs">
                      <FileText className="w-3 h-3 mr-2 text-slate-500"/> {ev.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-medium text-white text-xs">{getEntityName(ev.relatedEntityId)}</td>
                  <td className="px-6 py-4 text-xs">{ev.dateOfEvent}</td>
                  <td className="px-6 py-4 text-xs max-w-[150px] truncate" title={ev.locationClaim}>{ev.locationClaim}</td>
                  <td className="px-6 py-4 text-xs">
                    {getEntityName(ev.submittedById)}
                    {INITIAL_ENTITIES.find(e => e.id === ev.submittedById)?.isOfficerOfCourt && (
                      <Scale className="w-3 h-3 inline ml-2 text-amber-500" title="Officer of the Court" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderImport = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white flex items-center">
        <Upload className="mr-3 text-blue-500" /> Add Case Evidence
      </h2>
      <p className="text-slate-400">Manually add text from your PACER documents, SEC data, or new tracking coordinates into the analysis engine.</p>
      
      <form onSubmit={handleAddRecord} className="bg-slate-800 border border-slate-700 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Document Type</label>
            <select value={newRecord.type} onChange={e => setNewRecord({...newRecord, type: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm">
              <option>PACER Document</option>
              <option>SEC Filing</option>
              <option>Database/GPS Log</option>
              <option>Email Correspondence</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Related Case</label>
            <select value={newRecord.caseId} onChange={e => setNewRecord({...newRecord, caseId: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm">
              {INITIAL_CASES.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Date on Record</label>
            <input type="date" required value={newRecord.dateOfEvent} onChange={e => setNewRecord({...newRecord, dateOfEvent: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Location/Zip Claimed</label>
            <input type="text" required placeholder="e.g. Zip Code 31428" value={newRecord.locationClaim} onChange={e => setNewRecord({...newRecord, locationClaim: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm" />
          </div>
        </div>
        
        <div>
          <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Evidence Summary / Extracted Text</label>
          <textarea required rows={4} placeholder="Paste the text from the SEC data or PACER document here..." value={newRecord.summary} onChange={e => setNewRecord({...newRecord, summary: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm"></textarea>
        </div>

        <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded-lg font-medium transition-colors flex items-center">
          <Plus className="mr-2 w-4 h-4" /> Save Record to Database
        </button>
      </form>
    </div>
  );

  const renderAnalyzer = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center">
            <Crosshair className="mr-3 text-rose-500" /> Fraud & Anomaly Engine
          </h2>
          <p className="text-slate-400 mt-2 max-w-2xl text-sm">
            Scans evidence logs to detect spatial/temporal contradictions and database tampering (e.g., GPS mismatching Zip Codes).
          </p>
        </div>
        <button 
          onClick={runAnalysis}
          className="bg-rose-600 hover:bg-rose-700 text-white px-6 py-3 rounded-lg font-bold transition-all shadow-lg shadow-rose-900/30 flex items-center"
        >
          <Search className="mr-2 w-5 h-5" />
          {hasRunAnalysis ? 'Re-Run Analysis' : 'Execute System Scan'}
        </button>
      </div>

      {!hasRunAnalysis ? (
        <div className="bg-slate-800/50 border border-slate-700 border-dashed rounded-2xl p-12 text-center">
          <GitMerge className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-300">Ready for Cross-Reference</h3>
          <p className="text-slate-500 mt-2 text-sm">Click "Execute System Scan" to analyze {evidenceDB.length} documents against official narratives.</p>
        </div>
      ) : anomalies.length === 0 ? (
        <div className="bg-emerald-900/20 border border-emerald-800/50 rounded-xl p-8 text-center">
          <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-emerald-400">No Anomalies Detected</h3>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white">Detected Anomalies ({anomalies.length})</h3>
          </div>
          
          {anomalies.map(anomaly => (
            <div key={anomaly.id} className="bg-rose-950/20 border border-rose-900/50 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-rose-900/50 bg-rose-900/10 flex justify-between items-center">
                <div className="flex items-center">
                  <ShieldAlert className="w-6 h-6 text-rose-500 mr-3" />
                  <div>
                    <h4 className="font-bold text-rose-400">{anomaly.type}</h4>
                    <p className="text-xs text-slate-400 mt-1">ID: {anomaly.id} | Subject: {anomaly.entity}</p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <p className="text-slate-300 text-sm mb-6">{anomaly.description}</p>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Evidence A */}
                  <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
                    <span className="text-xs font-semibold bg-slate-800 text-slate-300 px-2 py-1 rounded mb-3 inline-block">Official Narrative</span>
                    <div className="space-y-2 text-xs">
                      <div className="flex"><span className="w-20 text-slate-500">Source:</span> <span className="text-white">{anomaly.evidenceA.type}</span></div>
                      <div className="flex items-center"><span className="w-20 text-slate-500">Location:</span> <span className="text-rose-400 font-mono bg-rose-900/20 px-1 rounded">{anomaly.evidenceA.locationClaim}</span></div>
                      <div className="pt-2 border-t border-slate-700 mt-2 text-slate-400 italic">"{anomaly.evidenceA.summary}"</div>
                    </div>
                  </div>

                  {/* Evidence B */}
                  <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
                    <span className="text-xs font-semibold bg-slate-800 text-slate-300 px-2 py-1 rounded mb-3 inline-block">Conflicting System Data</span>
                    <div className="space-y-2 text-xs">
                      <div className="flex"><span className="w-20 text-slate-500">Source:</span> <span className="text-white">{anomaly.evidenceB.type}</span></div>
                      <div className="flex items-center"><span className="w-20 text-slate-500">Location:</span> <span className="text-rose-400 font-mono bg-rose-900/20 px-1 rounded">{anomaly.evidenceB.locationClaim}</span></div>
                      <div className="pt-2 border-t border-slate-700 mt-2 text-slate-400 italic">"{anomaly.evidenceB.summary}"</div>
                    </div>
                  </div>
                </div>

                {/* AI Legal Memo Section */}
                <div className="mt-6 border-t border-slate-700/50 pt-6">
                  {apiError[anomaly.id] ? (
                     <div className="bg-rose-900/20 border border-rose-800/50 rounded-lg p-4 text-sm text-rose-200 flex justify-between items-center">
                       <span>{apiError[anomaly.id]}</span>
                       <button onClick={() => handleGenerateMemo(anomaly)} className="underline text-rose-400 hover:text-white">Retry</button>
                     </div>
                  ) : !memos[anomaly.id] && !isGeneratingMemo[anomaly.id] ? (
                    <button 
                      onClick={() => handleGenerateMemo(anomaly)}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center shadow-lg shadow-indigo-900/20"
                    >
                      <Sparkles className="w-4 h-4 mr-2 text-indigo-200" />
                      ✨ Draft Legal Defense Memo Based on Anomaly
                    </button>
                  ) : isGeneratingMemo[anomaly.id] ? (
                    <div className="flex items-center text-indigo-400 text-sm font-medium bg-indigo-900/10 inline-flex px-4 py-2 rounded-lg border border-indigo-900/30">
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Gemini is drafting legal analysis...
                    </div>
                  ) : (
                    <div className="bg-slate-900/50 rounded-lg p-5 border border-indigo-900/30">
                      <div className="flex items-center mb-3 text-indigo-400">
                        <Sparkles className="w-4 h-4 mr-2" />
                        <h5 className="font-semibold text-sm">AI Legal Defense Analysis</h5>
                      </div>
                      <div className="text-sm text-slate-300 space-y-3 leading-relaxed whitespace-pre-wrap">
                        {memos[anomaly.id]}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans flex flex-col md:flex-row">
      {/* Mobile/Desktop Navigation Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col md:h-screen sticky top-0 z-50">
        <div className="p-4 md:p-6 flex items-center border-b border-slate-800">
          <Scale className="w-6 h-6 md:w-8 md:h-8 text-blue-500 mr-3" />
          <div>
            <h1 className="font-bold text-lg md:text-xl tracking-tight text-white">LexOculus</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mt-0.5">Defense Engine</p>
          </div>
        </div>
        
        <nav className="flex flex-row md:flex-col overflow-x-auto md:overflow-visible flex-1 p-2 md:p-4 gap-2 md:space-y-2">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: Activity },
            { id: 'database', label: 'Evidence DB', icon: FileDigit },
            { id: 'import', label: 'Add Data', icon: Upload },
            { id: 'analyzer', label: 'Analyzer', icon: GitMerge }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex-shrink-0 flex items-center px-4 py-2.5 md:py-3 rounded-lg text-sm font-medium transition-colors ${
                activeTab === item.id 
                  ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent'
              }`}
            >
              <item.icon className={`w-4 h-4 md:w-5 md:h-5 mr-2 md:mr-3 ${activeTab === item.id ? 'text-blue-500' : 'text-slate-500'}`} />
              {item.label}
              {item.id === 'analyzer' && anomalies.length > 0 && (
                <span className="ml-auto bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded-full hidden md:inline-block">
                  {anomalies.length}
                </span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {activeTab === 'dashboard' && renderDashboard()}
          {activeTab === 'database' && renderDatabase()}
          {activeTab === 'import' && renderImport()}
          {activeTab === 'analyzer' && renderAnalyzer()}
        </div>
      </main>
    </div>
  );
}