import React, { useState, useRef, useEffect } from 'react';
import { Download, Plus, Trash2, Edit2, X, Save, FolderOpen, FileText, HelpCircle } from 'lucide-react';

const WaterpoloShotmap = () => {
  const [matchInfo, setMatchInfo] = useState({ name: '', period: '1', id: null });
  const [roster, setRoster] = useState([]);
  const [shots, setShots] = useState([]);
  const [savedMatches, setSavedMatches] = useState([]);
  const [showShotDialog, setShowShotDialog] = useState(false);
  const [showRosterDialog, setShowRosterDialog] = useState(false);
  const [showMatchesDialog, setShowMatchesDialog] = useState(false);
  const [currentShot, setCurrentShot] = useState(null);
  const [editingShot, setEditingShot] = useState(null);
  const [newPlayer, setNewPlayer] = useState({ name: '', capNumber: '' });
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [alertMessage, setAlertMessage] = useState(null);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportData, setExportData] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [viewMode, setViewMode] = useState('current');
  const [selectedMatches, setSelectedMatches] = useState([]);
  const [seasonShots, setSeasonShots] = useState([]);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importText, setImportText] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [filters, setFilters] = useState({
    players: [],
    outcomes: ['goal', 'save', 'miss'],
    periods: ['1', '2', '3', '4'],
    attackTypes: ['6vs6', '6vs5', '6vs4', 'strafworp']
  });
  const fieldRef = useRef(null);

  useEffect(() => { loadFromStorage(); }, []);
  useEffect(() => { if (!loading) saveToStorage(); }, [matchInfo, roster, shots, loading]);
  useEffect(() => { if (viewMode === 'season' && selectedMatches.length > 0) loadSeasonShots(); }, [selectedMatches, viewMode]);

  const loadSeasonShots = async () => {
    let allShots = [];
    for (const matchId of selectedMatches) {
      try {
        const matchData = await window.storage.get(`waterpolo_match_${matchId}`);
        if (matchData?.value) {
          const match = JSON.parse(matchData.value);
          if (match.shots) allShots = [...allShots, ...match.shots];
        }
      } catch (error) { console.error('Error loading match:', matchId); }
    }
    setSeasonShots(allShots);
  };

  const loadFromStorage = async () => {
    try {
      const rosterData = await window.storage.get('waterpolo_roster');
      if (rosterData) setRoster(JSON.parse(rosterData.value));
      const currentMatchData = await window.storage.get('waterpolo_current_match');
      if (currentMatchData) {
        const match = JSON.parse(currentMatchData.value);
        setMatchInfo(match.info);
        setShots(match.shots);
      }
      const matchListData = await window.storage.get('waterpolo_match_list');
      if (matchListData) setSavedMatches(JSON.parse(matchListData.value));
    } catch (error) { console.log('No saved data'); }
    setLoading(false);
  };

  const saveToStorage = async () => {
    try {
      await window.storage.set('waterpolo_roster', JSON.stringify(roster));
      await window.storage.set('waterpolo_current_match', JSON.stringify({ info: matchInfo, shots }));
      if (matchInfo.id) {
        await window.storage.set(`waterpolo_match_${matchInfo.id}`, JSON.stringify({ info: matchInfo, shots }));
        const existing = savedMatches.findIndex(m => m.id === matchInfo.id);
        if (existing >= 0) {
          const updated = [...savedMatches];
          updated[existing] = { ...updated[existing], shotCount: shots.length, date: new Date().toISOString() };
          setSavedMatches(updated);
          await window.storage.set('waterpolo_match_list', JSON.stringify(updated));
        }
      }
    } catch (error) { console.error('Error saving:', error); }
  };

  const saveCurrentMatch = async () => {
    if (!matchInfo.name) { setAlertMessage('Geef de wedstrijd eerst een naam!'); return false; }
    const matchId = matchInfo.id || `match_${Date.now()}`;
    const updatedMatchInfo = { ...matchInfo, id: matchId };
    setMatchInfo(updatedMatchInfo);
    try {
      await window.storage.set(`waterpolo_match_${matchId}`, JSON.stringify({ info: updatedMatchInfo, shots }));
      const existing = savedMatches.findIndex(m => m.id === matchId);
      let updated = [...savedMatches];
      const matchEntry = { id: matchId, name: matchInfo.name, date: new Date().toISOString(), shotCount: shots.length };
      if (existing >= 0) updated[existing] = matchEntry; else updated.push(matchEntry);
      setSavedMatches(updated);
      await window.storage.set('waterpolo_match_list', JSON.stringify(updated));
      setAlertMessage('Wedstrijd opgeslagen!');
      return true;
    } catch (error) { setAlertMessage('Er ging iets mis bij opslaan'); return false; }
  };

  const loadMatch = async (matchId) => {
    try {
      const matchData = await window.storage.get(`waterpolo_match_${matchId}`);
      if (matchData?.value) {
        const match = JSON.parse(matchData.value);
        if (match.info && match.shots) {
          setMatchInfo(match.info);
          setShots(match.shots);
          setShowMatchesDialog(false);
        } else setAlertMessage('Wedstrijd data is ongeldig');
      } else setAlertMessage('Kon wedstrijd niet vinden');
    } catch (error) { setAlertMessage('Kon wedstrijd niet laden'); }
  };

  const deleteMatch = async (matchId) => {
    try {
      try { await window.storage.delete(`waterpolo_match_${matchId}`); } catch (e) { console.log('Match not found'); }
      const updated = savedMatches.filter(m => m.id !== matchId);
      setSavedMatches(updated);
      await window.storage.set('waterpolo_match_list', JSON.stringify(updated));
      setDeleteConfirm(null);
      setAlertMessage('Wedstrijd verwijderd!');
    } catch (error) { setAlertMessage('Fout bij verwijderen'); }
  };

  const startNewMatch = async () => {
    if (shots.length > 0 && matchInfo.name && window.confirm('Wil je de huidige wedstrijd opslaan?')) await saveCurrentMatch();
    setMatchInfo({ name: '', period: '1', id: null });
    setShots([]);
  };

  const handleStrafworp = () => {
    const x = 50; // Midden voor het doel
    const y = 8.33; // 5 meter afstand
    
    // Tel hoeveel strafworpen er al zijn in deze positie
    const strafworpenCount = shots.filter(s => s.attackType === 'strafworp' && Math.abs(s.x - x) < 1 && Math.abs(s.y - y) < 1).length;
    
    // Voeg een kleine offset toe voor visualisatie als er al strafworpen zijn
    const offsetX = x + (strafworpenCount * 2 - 2); // Verschuif iets naar links/rechts
    
    setCurrentShot({ 
      x: offsetX, 
      y, 
      zone: getZone(offsetX, y), 
      outcome: 'goal', 
      player: '', 
      attackType: 'strafworp', 
      time: '0:00', 
      period: matchInfo.period,
      isStrafworp: true // Markeer als strafworp voor export
    });
    setEditingShot(null);
    setShowShotDialog(true);
  };

  const getZone = (x, y) => {
    if (y < 16) return x < 26.67 ? 1 : x <= 73.33 ? 2 : 3;
    if (y < 48) return 4 + Math.min(Math.floor(x / 20), 4);
    return 9 + Math.min(Math.floor(x / 20), 4);
  };

  const handleFieldClick = (e) => {
    if (viewMode === 'season') return;
    const rect = fieldRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setCurrentShot({ x, y, zone: getZone(x, y), outcome: 'goal', player: '', attackType: '6vs6', time: '0:00', period: matchInfo.period });
    setEditingShot(null);
    setShowShotDialog(true);
  };

  const saveShotDialog = () => {
    if (editingShot !== null) {
      const updated = [...shots];
      updated[editingShot] = currentShot;
      setShots(updated);
    } else setShots([...shots, { ...currentShot, id: Date.now() }]);
    setShowShotDialog(false);
    setCurrentShot(null);
    setEditingShot(null);
  };

  const getFilteredShots = () => {
    const allShots = viewMode === 'current' ? shots : seasonShots;
    return allShots.filter(shot => {
      if (filters.players.length > 0 && !filters.players.includes(shot.player)) return false;
      if (!filters.outcomes.includes(shot.outcome)) return false;
      if (!filters.periods.includes(shot.period || '1')) return false;
      if (!filters.attackTypes.includes(shot.attackType)) return false;
      return true;
    });
  };

  const getSortedShots = () => {
    return getFilteredShots().sort((a, b) => {
      const pA = parseInt(a.period) || 1, pB = parseInt(b.period) || 1;
      if (pA !== pB) return pA - pB;
      const parse = (t) => { const p = t.split(':'); return (parseInt(p[0]) || 0) * 60 + (parseInt(p[1]) || 0); };
      return parse(b.time) - parse(a.time);
    });
  };

  const exportCSV = () => {
    const headers = ['Wedstrijd', 'Periode', 'Zone', 'X', 'Y', 'Uitkomst', 'Speler', 'Cap#', 'Aanval', 'Tijd'];
    const rows = shots.map(s => {
      const p = roster.find(r => r.capNumber === s.player);
      return [matchInfo.name, s.period || matchInfo.period, s.zone, s.x.toFixed(2), s.y.toFixed(2), 
              s.outcome === 'goal' ? 'Raak' : s.outcome === 'save' ? 'Redding' : 'Mis', 
              p?.name || '', s.player, s.attackType, s.time];
    });
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${matchInfo.name || 'waterpolo'}_shotmap.csv`;
    a.click();
  };

  const exportImage = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 1440;
    canvas.height = 1450;
    
    // Title background
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(0, 0, 1440, 80);
    
    // Title text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Waterpolo Shotmap', 720, 30);
    ctx.font = 'bold 28px sans-serif';
    const modeText = viewMode === 'current' ? `${matchInfo.name || 'Huidige wedstrijd'}` : 
                     `Seizoen (${selectedMatches.length} wedstrijden)`;
    ctx.fillText(modeText, 720, 60);
    
    const offsetY = 100;
    
    // Background
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(0, offsetY, 1440, 1200);
    ctx.fillStyle = '#ef4444';
    ctx.globalAlpha = 0.3;
    ctx.fillRect(384, offsetY, 672, 192);
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(576, offsetY);
    ctx.lineTo(864, offsetY);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(572, offsetY, 8, 30);
    ctx.fillRect(860, offsetY, 8, 30);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, offsetY + 576);
    ctx.lineTo(1440, offsetY + 576);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    [[384,offsetY,384,offsetY+192],[1056,offsetY,1056,offsetY+192]].forEach(([x1,y1,x2,y2]) => { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); });
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(1440*i/5,offsetY+192); ctx.lineTo(1440*i/5,offsetY+1200); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0,offsetY+192); ctx.lineTo(1440,offsetY+192); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [[1,192,96],[2,720,96],[3,1248,96],[4,144,384],[5,432,384],[6,720,384],[7,1008,384],[8,1296,384],
     [9,144,888],[10,432,888],[11,720,888],[12,1008,888],[13,1296,888]].forEach(([n,x,y]) => ctx.fillText(n,x,y+offsetY));
    
    getFilteredShots().forEach(s => {
      const x = (s.x / 100) * 1440;
      const y = (s.y / 100) * 1200 + offsetY;
      ctx.fillStyle = s.outcome === 'goal' ? '#22c55e' : s.outcome === 'save' ? '#f97316' : '#ef4444';
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(s.player, x, y);
    });
    
    // Footer
    const footerY = offsetY + 1200;
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0, footerY, 1440, 150);
    
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Filters:', 20, footerY + 30);
    
    ctx.font = '20px sans-serif';
    let yPos = footerY + 60;
    
    if (viewMode === 'season') {
      const matchText = selectedMatches.map(id => savedMatches.find(m => m.id === id)?.name).filter(Boolean).join(', ');
      ctx.fillText(`Wedstrijden: ${matchText}`, 20, yPos);
      yPos += 30;
      
      const playerText = filters.players.length === 0 ? 'Alle spelers' :
                         roster.filter(p => filters.players.includes(p.capNumber)).map(p => `${p.name} (${p.capNumber})`).join(', ');
      ctx.fillText(`Spelers: ${playerText}`, 20, yPos);
      yPos += 30;
      
      const outcomeText = filters.outcomes.join(', ');
      const periodText = filters.periods.join(', ');
      const attackText = filters.attackTypes.join(', ');
      ctx.fillText(`Uitkomst: ${outcomeText} | Periodes: ${periodText} | Aanval: ${attackText}`, 20, yPos);
    } else {
      ctx.fillText(`Wedstrijd: ${matchInfo.name || 'Geen naam'}`, 20, yPos);
      yPos += 30;
      ctx.fillText(`Totaal schoten: ${shots.length} | Raak: ${shots.filter(s => s.outcome === 'goal').length} | Redding: ${shots.filter(s => s.outcome === 'save').length} | Mis: ${shots.filter(s => s.outcome === 'miss').length}`, 20, yPos);
    }
    
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `waterpolo_shotmap_${matchInfo.name || 'seizoen'}_${new Date().toISOString().split('T')[0]}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const toggleFilter = (type, value) => {
    setFilters(prev => {
      const arr = prev[type];
      return arr.includes(value) ? { ...prev, [type]: arr.filter(v => v !== value) } : { ...prev, [type]: [...arr, value] };
    });
  };

  const getStats = () => {
    const filtered = getFilteredShots();
    const total = filtered.length, goals = filtered.filter(s => s.outcome === 'goal').length;
    const saves = filtered.filter(s => s.outcome === 'save').length, misses = filtered.filter(s => s.outcome === 'miss').length;
    const percentage = total > 0 ? ((goals / total) * 100).toFixed(1) : 0;
    return { total, goals, saves, misses, percentage };
  };

  const exportTeam = async () => {
    const teamData = { roster, matches: [], exportDate: new Date().toISOString() };
    for (const match of savedMatches) {
      try {
        const matchData = await window.storage.get(`waterpolo_match_${match.id}`);
        if (matchData?.value) teamData.matches.push(JSON.parse(matchData.value));
      } catch (error) { console.error('Error loading match:', match.id); }
    }
    setExportData(JSON.stringify(teamData, null, 2));
    setShowExportDialog(true);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(exportData).then(() => {
      setAlertMessage('Data gekopieerd! Plak het in een .json bestand.');
      setShowExportDialog(false);
    }).catch(() => setAlertMessage('Kon niet kopiëren. Selecteer en kopieer handmatig (Cmd/Ctrl+C)'));
  };

  const importFromText = async () => {
    try {
      const teamData = JSON.parse(importText);
      console.log('Starting import...', teamData);
      
      // Set roster
      await window.storage.set('waterpolo_roster', JSON.stringify(teamData.roster || []));
      
      // Import all matches
      const matchList = [];
      for (const match of (teamData.matches || [])) {
        await window.storage.set(`waterpolo_match_${match.info.id}`, JSON.stringify(match));
        matchList.push({ 
          id: match.info.id, 
          name: match.info.name, 
          date: match.info.date || teamData.exportDate, 
          shotCount: match.shots.length 
        });
      }
      
      await window.storage.set('waterpolo_match_list', JSON.stringify(matchList));
      await window.storage.set('waterpolo_current_match', JSON.stringify({ info: { name: '', period: '1', id: null }, shots: [] }));
      
      setRoster(teamData.roster || []);
      setSavedMatches(matchList);
      setMatchInfo({ name: '', period: '1', id: null });
      setShots([]);
      
      setShowImportDialog(false);
      setImportText('');
      setAlertMessage(`Import gelukt! ${matchList.length} wedstrijden geïmporteerd.`);
    } catch (error) {
      console.error('Import error:', error);
      setAlertMessage('Fout: ' + error.message);
    }
  };

  const clearAllData = async () => {
    try {
      for (const match of savedMatches) {
        try { await window.storage.delete(`waterpolo_match_${match.id}`); } catch (e) {}
      }
      await window.storage.set('waterpolo_roster', JSON.stringify([]));
      await window.storage.set('waterpolo_match_list', JSON.stringify([]));
      await window.storage.set('waterpolo_current_match', JSON.stringify({ info: { name: '', period: '1', id: null }, shots: [] }));
      setRoster([]); setSavedMatches([]); setMatchInfo({ name: '', period: '1', id: null }); setShots([]); setSeasonShots([]); setSelectedMatches([]);
      setShowClearConfirm(false);
      setAlertMessage('Alle data gewist! Je kunt nu een andere dataset importeren.');
    } catch (error) { setAlertMessage('Fout bij wissen van data'); }
  };

  const getColor = (o) => o === 'goal' ? 'bg-green-500' : o === 'save' ? 'bg-orange-500' : 'bg-red-500';
  const getText = (o) => o === 'goal' ? 'Raak' : o === 'save' ? 'Redding' : 'Mis';
  const formatDate = (d) => new Date(d).toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' });

  if (loading) return <div className="min-h-screen bg-gray-100 flex items-center justify-center"><div className="text-xl">Laden...</div></div>;

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-6xl mx-auto bg-white rounded-lg shadow-lg p-6">
        <h1 className="text-3xl font-bold mb-2 text-center">Waterpolo Shotmap</h1>
        <p className="text-center text-sm text-gray-600 mb-6">
          <a href="https://ko-fi.com/paulzuiderduin" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">☕ Support op Ko-fi</a>
        </p>
        
        <div className="mb-6 p-4 bg-blue-50 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm text-gray-600">
              <p><strong>Tip:</strong> Export regelmatig je data als backup!</p>
              <p className="text-xs mt-1">Roster: {roster.length} spelers | Wedstrijden: {savedMatches.length}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={exportTeam} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"><Download size={16} />Export Data</button>
              <button onClick={() => setShowImportDialog(true)} className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2">
                <Plus size={16} />Import Data
              </button>
              <button onClick={() => setShowClearConfirm(true)} className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 flex items-center gap-2"><Trash2 size={16} />Wis Alles</button>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2 mb-6">
          <button onClick={startNewMatch} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"><Plus size={18} />Nieuwe Wedstrijd</button>
          <button onClick={saveCurrentMatch} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"><Save size={18} />Opslaan</button>
          <button onClick={() => setShowMatchesDialog(true)} className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2"><FolderOpen size={18} />Wedstrijden ({savedMatches.length})</button>
          <div className="ml-auto flex gap-2">
            <button onClick={() => setViewMode('current')} className={`px-4 py-2 rounded ${viewMode === 'current' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}>Huidige</button>
            <button onClick={() => setViewMode('season')} className={`px-4 py-2 rounded ${viewMode === 'season' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}>Seizoen</button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div>
          <button onClick={exportImage} className="w-full bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center justify-center gap-2"><Download size={18} />Download Shotmap</button>
        </div>

        <div>
            <label className="block text-sm font-medium mb-1">Wedstrijd</label>
            <input type="text" className="w-full border rounded px-3 py-2" value={matchInfo.name} onChange={(e) => setMatchInfo({...matchInfo, name: e.target.value})} placeholder="Team A vs Team B" disabled={viewMode === 'season'} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Periode</label>
            <select className="w-full border rounded px-3 py-2" value={matchInfo.period} onChange={(e) => setMatchInfo({...matchInfo, period: e.target.value})} disabled={viewMode === 'season'}>
              {[1,2,3,4].map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <button onClick={() => setShowRosterDialog(true)} className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center justify-center gap-2"><Plus size={18} />Roster ({roster.length})</button>
          </div>
        </div>

        {viewMode === 'season' && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="font-bold mb-3">Selecteer Wedstrijden</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
              {savedMatches.map(m => (
                <label key={m.id} className="flex items-center gap-2 p-2 border rounded hover:bg-white cursor-pointer">
                  <input type="checkbox" checked={selectedMatches.includes(m.id)} onChange={(e) => {
                    if (e.target.checked) setSelectedMatches([...selectedMatches, m.id]);
                    else setSelectedMatches(selectedMatches.filter(id => id !== m.id));
                  }} />
                  <span className="text-sm">{m.name}</span>
                </label>
              ))}
            </div>
            
            <h3 className="font-bold mb-3">Filters</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Spelers</label>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {roster.map(p => (
                    <label key={p.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={filters.players.length === 0 || filters.players.includes(p.capNumber)} onChange={() => toggleFilter('players', p.capNumber)} />
                      {p.name} ({p.capNumber})
                    </label>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Uitkomst</label>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.outcomes.includes('goal')} onChange={() => toggleFilter('outcomes', 'goal')} />Raak</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.outcomes.includes('save')} onChange={() => toggleFilter('outcomes', 'save')} />Redding</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.outcomes.includes('miss')} onChange={() => toggleFilter('outcomes', 'miss')} />Mis</label>
                </div>
                
                <label className="block text-sm font-medium mb-2 mt-4">Periode</label>
                <div className="flex gap-2">
                  {['1','2','3','4'].map(p => <label key={p} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={filters.periods.includes(p)} onChange={() => toggleFilter('periods', p)} />{p}</label>)}
                </div>
                
                <label className="block text-sm font-medium mb-2 mt-4">Aanval</label>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.attackTypes.includes('6vs6')} onChange={() => toggleFilter('attackTypes', '6vs6')} />6 vs 6</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.attackTypes.includes('6vs5')} onChange={() => toggleFilter('attackTypes', '6vs5')} />6 vs 5</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.attackTypes.includes('6vs4')} onChange={() => toggleFilter('attackTypes', '6vs4')} />6 vs 4</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.attackTypes.includes('strafworp')} onChange={() => toggleFilter('attackTypes', 'strafworp')} />Strafworp</label>
                </div>
              </div>
            </div>
            
            <div className="mt-4 p-3 bg-blue-50 rounded">
              <h4 className="font-bold mb-2">Statistieken</h4>
              <div className="grid grid-cols-4 gap-2 text-sm">
                <div><span className="font-medium">Totaal:</span> {getStats().total}</div>
                <div className="text-green-600"><span className="font-medium">Raak:</span> {getStats().goals}</div>
                <div className="text-orange-600"><span className="font-medium">Redding:</span> {getStats().saves}</div>
                <div className="text-red-600"><span className="font-medium">Mis:</span> {getStats().misses}</div>
              </div>
              <div className="mt-2 text-sm"><span className="font-medium">Succespercentage:</span> {getStats().percentage}%</div>
            </div>
          </div>
        )}

        <div className="mb-6">
          <div ref={fieldRef} className="relative bg-blue-400 rounded-lg border-4 border-gray-800" style={{width:'100%',maxWidth:'720px',height:'600px',margin:'0 auto',cursor: viewMode === 'current' ? 'crosshair' : 'default'}} onClick={handleFieldClick}>
            <div className="absolute top-0 h-1 bg-red-600" style={{left:'40%',width:'20%'}}></div>
            <div className="absolute top-0 w-1 h-4 bg-white" style={{left:'40%'}}></div>
            <div className="absolute top-0 w-1 h-4 bg-white" style={{left:'60%'}}></div>
            <div className="absolute top-0 bg-red-500 opacity-30" style={{left:'26.67%',width:'46.66%',height:'16%'}}></div>
            <div className="absolute left-0 right-0 h-1 bg-yellow-400" style={{top:'48%'}}></div>
            <div className="absolute top-0 w-0.5 bg-white opacity-60" style={{left:'26.67%',height:'16%'}}></div>
            <div className="absolute top-0 w-0.5 bg-white opacity-60" style={{left:'73.33%',height:'16%'}}></div>
            {[1,2,3,4].map(i => <div key={i} className="absolute bottom-0 w-0.5 bg-white opacity-60" style={{left:(i*20)+'%',height:'84%',top:'16%'}}></div>)}
            <div className="absolute left-0 right-0 h-0.5 bg-white opacity-60" style={{top:'16%'}}></div>
            {[[1,'13.33%','8%'],[2,'50%','8%'],[3,'86.67%','8%'],[4,'10%','32%'],[5,'30%','32%'],[6,'50%','32%'],[7,'70%','32%'],[8,'90%','32%'],
              [9,'10%','74%'],[10,'30%','74%'],[11,'50%','74%'],[12,'70%','74%'],[13,'90%','74%']].map(([n,l,t]) => 
              <div key={n} className="absolute text-white font-bold text-lg pointer-events-none drop-shadow-lg" style={{left:l,top:t,transform:'translate(-50%,-50%)'}}>{n}</div>)}
            {getFilteredShots().map(s => {
              const isStrafworp = s.attackType === 'strafworp';
              return (
                <div 
                  key={s.id} 
                  className={'absolute flex items-center justify-center text-white font-bold text-xs border-2 shadow-md pointer-events-none ' + (isStrafworp ? 'w-7 h-7 border-yellow-400 ' : 'w-5 h-5 border-white ') + getColor(s.outcome) + (isStrafworp ? ' rounded-sm' : ' rounded-full')} 
                  style={{left:s.x+'%',top:s.y+'%',transform:'translate(-50%,-50%)'}}
                >
                  {isStrafworp ? `P${s.player}` : s.player}
                </div>
              );
            })}
          </div>
          <div className="flex justify-center gap-2 mt-2">
            <p className="text-sm text-center">Klik op het veld om een schot toe te voegen</p>
            {viewMode === 'current' && (
              <button onClick={handleStrafworp} className="text-sm bg-yellow-500 text-white px-3 py-1 rounded hover:bg-yellow-600">
                + Strafworp
              </button>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold mb-4">Schoten ({getSortedShots().length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border p-2 text-left">Periode</th>
                  <th className="border p-2 text-left">Zone</th>
                  <th className="border p-2 text-left">Speler</th>
                  <th className="border p-2 text-left">Uitkomst</th>
                  <th className="border p-2 text-left">Aanval</th>
                  <th className="border p-2 text-left">Tijd</th>
                  <th className="border p-2 text-left">Acties</th>
                </tr>
              </thead>
              <tbody>
                {getSortedShots().map(s => {
                  const p = roster.find(r => r.capNumber === s.player);
                  const idx = viewMode === 'current' ? shots.findIndex(x => x.id === s.id) : -1;
                  return (
                    <tr key={s.id} className="hover:bg-gray-50">
                      <td className="border p-2 font-semibold">{s.period || matchInfo.period}</td>
                      <td className="border p-2 font-semibold">{s.zone}</td>
                      <td className="border p-2">{p ? `${p.name} (${s.player})` : s.player}</td>
                      <td className="border p-2"><span className={'inline-block px-2 py-1 rounded text-white text-sm '+getColor(s.outcome)}>{getText(s.outcome)}</span></td>
                      <td className="border p-2">{s.attackType}</td>
                      <td className="border p-2">{s.time}</td>
                      <td className="border p-2">
                        {viewMode === 'current' && idx >= 0 && (
                          <div className="flex gap-2">
                            <button onClick={() => { setCurrentShot(shots[idx]); setEditingShot(idx); setShowShotDialog(true); }} className="text-blue-600 hover:text-blue-800"><Edit2 size={18} /></button>
                            <button onClick={() => setShots(shots.filter((_,i) => i !== idx))} className="text-red-600 hover:text-red-800"><Trash2 size={18} /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showShotDialog && currentShot && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">{editingShot !== null ? 'Bewerken' : 'Nieuw'} (Zone {currentShot.zone})</h3>
              <button onClick={() => setShowShotDialog(false)}><X size={24} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Uitkomst</label>
                <select className="w-full border rounded px-3 py-2" value={currentShot.outcome} onChange={(e) => setCurrentShot({...currentShot, outcome: e.target.value})}>
                  <option value="goal">Raak</option>
                  <option value="save">Redding</option>
                  <option value="miss">Mis</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Speler</label>
                <select className="w-full border rounded px-3 py-2" value={currentShot.player} onChange={(e) => setCurrentShot({...currentShot, player: e.target.value})}>
                  <option value="">Selecteer</option>
                  {roster.map(r => <option key={r.id} value={r.capNumber}>{r.name} ({r.capNumber})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Aanval</label>
                <select className="w-full border rounded px-3 py-2" value={currentShot.attackType} onChange={(e) => setCurrentShot({...currentShot, attackType: e.target.value})}>
                  <option value="6vs6">6 vs 6</option>
                  <option value="6vs5">6 vs 5</option>
                  <option value="6vs4">6 vs 4</option>
                  <option value="strafworp">Strafworp</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Tijd (mm:ss)</label>
                <input type="text" className="w-full border rounded px-3 py-2" value={currentShot.time} onChange={(e) => setCurrentShot({...currentShot, time: e.target.value})} placeholder="0:00" />
              </div>
              <button onClick={saveShotDialog} className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Opslaan</button>
            </div>
          </div>
        </div>
      )}

      {showRosterDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Roster</h3>
              <button onClick={() => setShowRosterDialog(false)}><X size={24} /></button>
            </div>
            <div className="flex gap-2 mb-4">
              <input type="text" className="flex-1 border rounded px-3 py-2" placeholder="Naam" value={newPlayer.name} onChange={(e) => setNewPlayer({...newPlayer, name: e.target.value})} />
              <input type="text" className="w-20 border rounded px-3 py-2" placeholder="Cap#" value={newPlayer.capNumber} onChange={(e) => setNewPlayer({...newPlayer, capNumber: e.target.value})} />
              <button onClick={() => { if (newPlayer.name && newPlayer.capNumber) { setRoster([...roster, {...newPlayer, id: Date.now()}]); setNewPlayer({name:'',capNumber:''}); }}} className="bg-blue-600 text-white px-4 py-2 rounded"><Plus size={18} /></button>
            </div>
            <div className="max-h-64 overflow-y-auto">
              {roster.sort((a, b) => parseInt(a.capNumber) - parseInt(b.capNumber)).map(r => <div key={r.id} className="flex justify-between p-2 hover:bg-gray-50 rounded"><span>{r.name} ({r.capNumber})</span><button onClick={() => setRoster(roster.filter(p => p.id !== r.id))} className="text-red-600"><Trash2 size={18} /></button></div>)}
            </div>
          </div>
        </div>
      )}

      {showMatchesDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Wedstrijden</h3>
              <button onClick={() => setShowMatchesDialog(false)}><X size={24} /></button>
            </div>
            {savedMatches.length === 0 ? (
              <p className="text-gray-500 text-center py-8">Geen wedstrijden</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {savedMatches.map(m => (
                  <div key={m.id} className="flex items-center justify-between p-4 border rounded hover:bg-gray-50">
                    <div>
                      <div className="font-semibold">{m.name}</div>
                      <div className="text-sm text-gray-600">{formatDate(m.date)} • {m.shotCount} schoten</div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => loadMatch(m.id)} className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"><FileText size={18} />Laden</button>
                      <button onClick={() => setDeleteConfirm(m.id)} className="bg-red-600 text-white px-4 py-2 rounded"><Trash2 size={18} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full">
            <h3 className="text-xl font-bold mb-4">Wedstrijd verwijderen?</h3>
            <p className="mb-6">Weet je zeker dat je deze wedstrijd wilt verwijderen?</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400">Annuleren</button>
              <button onClick={() => deleteMatch(deleteConfirm)} className="flex-1 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700">Verwijderen</button>
            </div>
          </div>
        </div>
      )}

      {showClearConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4 text-red-600">⚠️ Alle data wissen?</h3>
            <p className="mb-6">Dit verwijdert:</p>
            <ul className="list-disc ml-6 mb-6 text-sm">
              <li>Alle {roster.length} spelers uit het roster</li>
              <li>Alle {savedMatches.length} opgeslagen wedstrijden</li>
              <li>De huidige wedstrijd</li>
            </ul>
            <p className="font-bold mb-6">⚠️ Deze actie kan NIET ongedaan worden! Zorg dat je een export hebt gemaakt!</p>
            <div className="flex gap-2">
              <button onClick={() => setShowClearConfirm(false)} className="flex-1 bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400">Annuleren</button>
              <button onClick={clearAllData} className="flex-1 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700">Ja, Wis Alles</button>
            </div>
          </div>
        </div>
      )}

      {showExportDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-96 flex flex-col">
            <h3 className="text-xl font-bold mb-4">Export Data</h3>
            <p className="text-sm mb-4">1. Klik in het tekstvak en druk Ctrl+A (of Cmd+A) om alles te selecteren<br/>2. Druk Ctrl+C (of Cmd+C) om te kopiëren<br/>3. Plak in een nieuw .json bestand</p>
            <textarea readOnly value={exportData} className="flex-1 border rounded px-3 py-2 font-mono text-xs mb-4 overflow-auto" onClick={(e) => e.target.select()} />
            <div className="flex gap-2">
              <button onClick={() => setShowExportDialog(false)} className="flex-1 bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400">Sluiten</button>
            </div>
          </div>
        </div>
      )}

      {showImportDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-96 flex flex-col">
            <h3 className="text-xl font-bold mb-4">Import Data</h3>
            <p className="text-sm mb-4">Plak je JSON data hieronder:</p>
            <textarea value={importText} onChange={(e) => setImportText(e.target.value)} className="flex-1 border rounded px-3 py-2 font-mono text-xs mb-4 overflow-auto" placeholder='{"roster": [], "matches": [...]}' />
            <div className="flex gap-2">
              <button onClick={importFromText} className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Importeren</button>
              <button onClick={() => setShowImportDialog(false)} className="flex-1 bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400">Annuleren</button>
            </div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-3xl w-full max-h-96 overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-2xl font-bold">📖 Handleiding Waterpolo Shotmap</h3>
              <button onClick={() => setShowHelp(false)}><X size={24} /></button>
            </div>
            
            <div className="space-y-4 text-sm">
              <div>
                <h4 className="font-bold text-lg mb-2">🎯 Wedstrijden Registreren</h4>
                <ol className="list-decimal ml-6 space-y-1">
                  <li>Voeg eerst spelers toe via de <strong>Roster</strong> knop (naam + rugnummer)</li>
                  <li>Geef je wedstrijd een naam (bijv. "Team A vs Team B")</li>
                  <li>Klik op het veld om schoten toe te voegen</li>
                  <li>Selecteer uitkomst (raak/redding/mis), speler, aanval type en tijd</li>
                  <li>Klik <strong>Opslaan</strong> om de wedstrijd op te slaan</li>
                </ol>
              </div>

              <div>
                <h4 className="font-bold text-lg mb-2">💾 Data Exporteren</h4>
                <ol className="list-decimal ml-6 space-y-1">
                  <li>Klik op <strong>Export Data</strong> (blauw, rechtsboven)</li>
                  <li>Selecteer alle tekst in het popup venster (Ctrl+A of Cmd+A)</li>
                  <li>Kopieer de tekst (Ctrl+C of Cmd+C)</li>
                  <li>Plak in een nieuw tekstbestand en sla op als <code>.json</code></li>
                  <li>Dit bestand bevat AL je wedstrijden en roster data</li>
                </ol>
              </div>

              <div>
                <h4 className="font-bold text-lg mb-2">📥 Data Importeren</h4>
                <ol className="list-decimal ml-6 space-y-1">
                  <li>Klik op <strong>Import Data</strong> (paars, rechtsboven)</li>
                  <li>Plak je geëxporteerde JSON data in het tekstveld</li>
                  <li>Klik <strong>Importeren</strong></li>
                  <li>⚠️ Let op: Dit vervangt ALL huidige data!</li>
                </ol>
              </div>

              <div>
                <h4 className="font-bold text-lg mb-2">📊 Analytics App Gebruiken</h4>
                <ol className="list-decimal ml-6 space-y-1">
                  <li>Exporteer je data vanuit deze Shotmap app</li>
                  <li>Open de <strong>Waterpolo Analytics</strong> app</li>
                  <li>Plak je JSON data in het import veld</li>
                  <li>Bekijk heatmaps, statistieken en filters!</li>
                  <li>Download professionele heatmap afbeeldingen</li>
                </ol>
              </div>

              <div>
                <h4 className="font-bold text-lg mb-2">🗺️ Seizoen Modus</h4>
                <p className="ml-6">Klik op <strong>Seizoen</strong> (rechtsboven) om:</p>
                <ul className="list-disc ml-12 space-y-1">
                  <li>Meerdere wedstrijden tegelijk te bekijken</li>
                  <li>Filters toe te passen (speler, periode, uitkomst)</li>
                  <li>Seizoensstatistieken te zien</li>
                </ul>
              </div>

              <div className="bg-yellow-50 p-3 rounded border border-yellow-200">
                <p className="font-bold">💡 Tips:</p>
                <ul className="list-disc ml-6 mt-2 space-y-1">
                  <li>Export regelmatig je data als backup!</li>
                  <li>Gebruik duidelijke wedstrijdnamen (datum + tegenstander)</li>
                  <li>Download shotmaps als afbeelding voor presentaties</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {alertMessage && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full">
            <p className="mb-4">{alertMessage}</p>
            <button onClick={() => setAlertMessage(null)} className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">OK</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WaterpoloShotmap;
