import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Battery, BatteryCharging, Calendar, Users, Zap, Check, RotateCcw, Plus, X, Search, Phone, ArrowRight, ArrowLeft, Upload, FileSpreadsheet, Settings, AlertTriangle, LayoutGrid, Home, CheckCircle2, Circle, Trash2, PlusSquare, Palette, UserPlus, Filter, Wand2, RefreshCw, ArrowDownToLine, MapPin, Edit3, Download, Save, FileJson } from 'lucide-react';

// --- Types ---

interface BatteryItem {
  id: string; // The number on the battery e.g. "101" or "DS101"
  status: 'available' | 'rented' | 'maintenance';
  assignedTo: string | null; // Customer Serial No
  color?: string; // Visual color for the series
}

interface Customer {
  serialNo: string;
  name: string;
  mobile?: string;
  market: string;
  currentBatteryIds: string[]; // Array of strings
  lastTransaction?: string; // ISO Date string
}

// --- Constants ---

const DEFAULT_MARKETS = ['Sunday', 'Wednesday', 'Friday', 'Daily'];

const COLORS = [
  { name: 'Standard (Black)', value: '#171717' },
  { name: 'Red Series', value: '#ef4444' },
  { name: 'Blue Series', value: '#3b82f6' },
  { name: 'Green Series', value: '#22c55e' },
  { name: 'Yellow Series', value: '#eab308' },
  { name: 'Purple Series', value: '#a855f7' },
  { name: 'White/Silver', value: '#a3a3a3' },
];

// --- Helper Functions ---

const smartSortBatteries = (a: BatteryItem, b: BatteryItem) => {
  // Extract non-digit prefix
  const regex = /^([a-zA-Z]*)(\d+)$/;
  const matchA = a.id.match(regex);
  const matchB = b.id.match(regex);

  // If both match pattern (prefix + number)
  if (matchA && matchB) {
    const prefixA = matchA[1].toLowerCase();
    const prefixB = matchB[1].toLowerCase();
    
    // Different prefixes? Sort by prefix
    if (prefixA < prefixB) return -1;
    if (prefixA > prefixB) return 1;
    
    // Same prefix? Sort by number
    return parseInt(matchA[2]) - parseInt(matchB[2]);
  }
  
  // Fallback to simple alphanumeric sort
  return a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' });
};

// --- Main App Component ---

const App = () => {
  // --- State ---
  const [activeView, setActiveView] = useState<'home' | 'market' | 'inventory' | 'customers'>('home');
  const [operationMode, setOperationMode] = useState<'give' | 'return'>('give');
  
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [batteries, setBatteries] = useState<BatteryItem[]>([]);
  const [markets, setMarkets] = useState<string[]>(DEFAULT_MARKETS);
  const [selectedMarket, setSelectedMarket] = useState<string>('');
  
  // Interaction State
  const [interactingCustomer, setInteractingCustomer] = useState<Customer | null>(null);
  const [showSearch, setShowSearch] = useState(false);

  // --- Effects ---
  useEffect(() => {
    const savedCustomers = localStorage.getItem('battery_customers_v6');
    const savedBatteries = localStorage.getItem('battery_inventory_v6');
    const savedMarkets = localStorage.getItem('battery_markets_v1');

    if (savedMarkets) {
        const m = JSON.parse(savedMarkets);
        setMarkets(m);
        setSelectedMarket(m[0] || 'Daily');
    } else {
        setSelectedMarket(DEFAULT_MARKETS[0]);
    }

    if (savedCustomers) {
      setCustomers(JSON.parse(savedCustomers));
    } else {
      setCustomers([]);
    }

    if (savedBatteries) {
      setBatteries(JSON.parse(savedBatteries));
    } else {
      setBatteries([]);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('battery_customers_v6', JSON.stringify(customers));
  }, [customers]);

  useEffect(() => {
     localStorage.setItem('battery_inventory_v6', JSON.stringify(batteries));
  }, [batteries]);

  useEffect(() => {
      localStorage.setItem('battery_markets_v1', JSON.stringify(markets));
  }, [markets]);

  // --- Logic ---

  const handleAddMarket = (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      if (markets.some(m => m.toLowerCase() === trimmed.toLowerCase())) {
          alert("Market already exists!");
          return;
      }
      setMarkets(prev => [...prev, trimmed]);
  };

  const handleRemoveMarketDefinition = (name: string) => {
      // Check if any customer is using this market
      const inUse = customers.some(c => c.market === name);
      if (inUse) {
          alert(`Cannot delete market "${name}" because it contains customers. Delete the customers first.`);
          return;
      }
      if (!confirm(`Delete market definition "${name}"?`)) return;
      
      const newMarkets = markets.filter(m => m !== name);
      setMarkets(newMarkets);
      if (selectedMarket === name) {
          setSelectedMarket(newMarkets[0] || '');
      }
  };
  
  const handleGiveMultiple = (batteryIds: string[]) => {
    if (!interactingCustomer) return;
    
    // Update Customer
    const updatedCustomers = customers.map(c => 
      c.serialNo === interactingCustomer.serialNo 
        ? { 
            ...c, 
            currentBatteryIds: [...c.currentBatteryIds, ...batteryIds], 
            lastTransaction: new Date().toISOString() 
          } 
        : c
    );

    // Update Batteries
    const updatedBatteries = batteries.map(b => {
      if (batteryIds.includes(b.id)) {
        return { ...b, status: 'rented' as const, assignedTo: interactingCustomer.serialNo };
      }
      return b;
    });

    setCustomers(updatedCustomers);
    setBatteries(updatedBatteries);
    setInteractingCustomer(null);
  };

  // Handles both Full and Partial Returns
  const handleReturn = (idsToReturn: string[]) => {
    if (!interactingCustomer) return;
    
    // 1. Remove returned IDs from Customer's list (Keep the ones NOT in idsToReturn)
    const updatedCustomers = customers.map(c => 
      c.serialNo === interactingCustomer.serialNo 
        ? { ...c, currentBatteryIds: c.currentBatteryIds.filter(id => !idsToReturn.includes(id)), lastTransaction: new Date().toISOString() } 
        : c
    );

    // 2. Set status to 'available' for returned batteries
    const updatedBatteries = batteries.map(b => 
      idsToReturn.includes(b.id)
        ? { ...b, status: 'available' as const, assignedTo: null } 
        : b
    );

    setCustomers(updatedCustomers);
    setBatteries(updatedBatteries);
    setInteractingCustomer(null);
  };

  const handleImport = (importedCustomers: Customer[]) => {
    const newCustomers = [...customers];
    
    importedCustomers.forEach(imported => {
      const idx = newCustomers.findIndex(c => c.serialNo === imported.serialNo);
      if (idx >= 0) {
        newCustomers[idx] = { ...newCustomers[idx], ...imported }; 
      } else {
        newCustomers.push(imported);
      }
    });
    
    setCustomers(newCustomers);
    alert(`Imported ${importedCustomers.length} customers successfully.`);
  };

  const handleFullRestore = (data: any) => {
      try {
          if (data.customers) setCustomers(data.customers);
          if (data.batteries) setBatteries(data.batteries);
          if (data.markets) setMarkets(data.markets);
          alert("System restored successfully!");
      } catch (e) {
          alert("Invalid backup file.");
      }
  };

  const handleAddCustomer = (newCustomer: Customer) => {
    if (customers.some(c => c.serialNo === newCustomer.serialNo)) {
        alert(`Serial Number ${newCustomer.serialNo} already exists!`);
        return;
    }
    setCustomers(prev => [...prev, newCustomer]);
    // No alert to keep flow fast
  };

  const handleDeleteCustomer = (serialNo: string, autoShift: boolean) => {
     const deletedInt = parseInt(serialNo);

     // 1. Return any batteries they hold
     const customer = customers.find(c => c.serialNo === serialNo);
     
     // PREPARE BATTERY UPDATE
     let nextBatteries = [...batteries];
     
     if (customer && customer.currentBatteryIds.length > 0) {
         nextBatteries = nextBatteries.map(b => 
             customer.currentBatteryIds.includes(b.id) 
             ? { ...b, status: 'available' as const, assignedTo: null } 
             : b
         );
     }

     // 2. Delete Customer
     const nextCustomers = customers.filter(c => c.serialNo !== serialNo);

     // 3. Auto-Shift (Renumber Logic)
     if (autoShift && !isNaN(deletedInt)) {
         // Shift Customers
         for (let i = 0; i < nextCustomers.length; i++) {
             const c = nextCustomers[i];
             const cInt = parseInt(c.serialNo);
             if (!isNaN(cInt) && cInt > deletedInt) {
                 nextCustomers[i] = { ...c, serialNo: (cInt - 1).toString() };
             }
         }

         // Shift Battery Assignments for those who moved
         // Note: We already cleared the deleted customer's batteries above.
         // Now we need to update 'assignedTo' for any battery held by a shifted customer.
         nextBatteries = nextBatteries.map(b => {
             if (b.assignedTo) {
                 const assignedInt = parseInt(b.assignedTo);
                 if (!isNaN(assignedInt) && assignedInt > deletedInt) {
                     return { ...b, assignedTo: (assignedInt - 1).toString() };
                 }
             }
             return b;
         });
     }

     setBatteries(nextBatteries);
     setCustomers(nextCustomers);
  };

  const handleDeleteMarketCustomers = (marketName: string) => {
      const customersToDelete = customers.filter(c => c.market === marketName);
      if (customersToDelete.length === 0) return;

      if (!confirm(`Delete all ${customersToDelete.length} customers in ${marketName}? Any rented batteries will be marked as returned.`)) return;

      // 1. Collect all battery IDs held by these customers
      const batteryIdsToReturn: string[] = [];
      customersToDelete.forEach(c => batteryIdsToReturn.push(...c.currentBatteryIds));

      // 2. Return batteries
      if (batteryIdsToReturn.length > 0) {
        setBatteries(prev => prev.map(b => 
            batteryIdsToReturn.includes(b.id) 
            ? { ...b, status: 'available', assignedTo: null } 
            : b
        ));
      }

      // 3. Delete customers
      setCustomers(prev => prev.filter(c => c.market !== marketName));
  };
  
  const handleBulkAdd = (prefix: string, start: number, end: number, color: string) => {
    if (start > end) {
      alert("Start number must be smaller than End number");
      return;
    }
    const existingIds = new Set(batteries.map(b => b.id.toLowerCase()));
    const toAdd: BatteryItem[] = [];
    
    for (let i = start; i <= end; i++) {
        const id = `${prefix}${i}`;
        if (!existingIds.has(id.toLowerCase())) {
            toAdd.push({ id, status: 'available', assignedTo: null, color: color });
        }
    }
    
    if (toAdd.length === 0) {
       alert("All batteries in this range already exist.");
       return;
    }

    const nextBatteries = [...batteries, ...toAdd].sort(smartSortBatteries);
    setBatteries(nextBatteries);
    alert(`Successfully added ${toAdd.length} new batteries (${prefix}${start}-${end}).`);
  };

  const handleBulkColorUpdate = (prefix: string, start: number, end: number, color: string) => {
    if (start > end) {
      alert("Start number must be smaller than End number");
      return;
    }

    const idsToUpdate = new Set<string>();
    for (let i = start; i <= end; i++) {
        idsToUpdate.add(`${prefix}${i}`.trim().toLowerCase());
    }

    let count = 0;
    const nextBatteries = batteries.map(b => {
        if (idsToUpdate.has(b.id.trim().toLowerCase())) {
            count++;
            return { ...b, color };
        }
        return b;
    });

    if (count === 0) {
        alert("No batteries found in this range to update.");
        return;
    }

    setBatteries(nextBatteries);
    alert(`Updated color for ${count} batteries.`);
  };

  const handleBulkDelete = (prefix: string, start: number, end: number) => {
      if (start > end) {
        alert("Start number must be smaller than End number");
        return;
      }
      
      const idsToDelete = [];
      for (let i = start; i <= end; i++) idsToDelete.push(`${prefix}${i}`);
      
      if (!confirm(`Delete ${idsToDelete.length} batteries (${prefix}${start}-${end})? This cannot be undone.`)) return;

      handleDeleteBatteries(idsToDelete);
  };

  const handleDeleteBatteries = (idsToDelete: string[]) => {
      if (idsToDelete.length === 0) return;
      
      const deleteSet = new Set(idsToDelete.map(id => id.trim().toLowerCase()));

      // 1. Delete from Batteries
      const nextBatteries = batteries.filter(b => !deleteSet.has(b.id.trim().toLowerCase()));
      setBatteries(nextBatteries);

      // 2. Cleanup Customers (Remove these batteries if they are currently assigned)
      const nextCustomers = customers.map(c => ({
        ...c,
        currentBatteryIds: c.currentBatteryIds.filter(bid => !deleteSet.has(bid.trim().toLowerCase()))
      }));
      setCustomers(nextCustomers);
    };

  const navigateToMarket = (mode: 'give' | 'return') => {
    setOperationMode(mode);
    setActiveView('market');
  };

  const promptAddMarket = () => {
    const name = window.prompt("Enter new Market Name:");
    if (name) handleAddMarket(name);
  };

  // --- Render ---
  return (
    <div className="flex flex-col h-full bg-black text-white font-sans overflow-hidden">
      
      {/* 1. Top Bar */}
      <div className="bg-neutral-900 px-3 py-3 shadow-lg z-20 flex flex-col gap-2 border-b border-neutral-800 shrink-0">
        <div className="flex items-center justify-between">
           <div className="flex items-center gap-3">
             {activeView !== 'home' ? (
                <button onClick={() => setActiveView('home')} className="p-1 -ml-1 text-neutral-400 active:text-white">
                    <ArrowLeft size={24} />
                </button>
             ) : (
                <div className="w-8 h-8 bg-yellow-500 rounded flex items-center justify-center text-black font-bold shadow-lg shadow-yellow-500/20">
                    <Zap size={20} fill="currentColor" />
                </div>
             )}
             <h1 className="font-bold text-xl tracking-tight">Volt<span className="text-yellow-500">Rent</span></h1>
           </div>
           
           <div className="flex gap-2">
              <button onClick={() => setShowSearch(true)} className="p-2 bg-neutral-800 rounded-full text-blue-400 border border-neutral-700 active:bg-neutral-700">
                 <Search size={20} />
              </button>
           </div>
        </div>

        {/* Global Market Selector */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar">
            {markets.map(m => (
            <button
                key={m}
                onClick={() => setSelectedMarket(m)}
                className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-bold uppercase transition-all border ${
                selectedMarket === m 
                    ? 'bg-yellow-500 text-black border-yellow-500 shadow-lg shadow-yellow-500/20' 
                    : 'bg-neutral-800 text-neutral-500 border-neutral-800'
                }`}
            >
                {m}
            </button>
            ))}
            {/* Quick Add Market Button */}
            <button 
                onClick={promptAddMarket}
                className="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold uppercase bg-neutral-800 text-neutral-400 border border-neutral-700 active:bg-neutral-700"
            >
                +
            </button>
        </div>
      </div>

      {/* 2. Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        {activeView === 'home' && (
            <HomeView 
                onNavigateMarket={navigateToMarket} 
                onNavigateInventory={() => setActiveView('inventory')}
                onNavigateCustomers={() => setActiveView('customers')}
                stats={{
                    customers: customers.length,
                    batteriesRented: batteries.filter(b => b.status === 'rented').length,
                    batteriesTotal: batteries.length
                }}
            />
        )}

        {activeView === 'market' && (
          <MarketStreetView 
            customers={customers}
            markets={markets}
            selectedMarket={selectedMarket}
            operationMode={operationMode}
            setOperationMode={setOperationMode}
            onSelectCustomer={setInteractingCustomer}
          />
        )}

        {activeView === 'inventory' && (
          <InventoryView 
            batteries={batteries} 
            customers={customers} 
            onBulkAdd={handleBulkAdd}
            onBulkColorUpdate={handleBulkColorUpdate}
            onBulkDelete={handleBulkDelete}
            onDeleteSpecific={handleDeleteBatteries}
          />
        )}
        
        {activeView === 'customers' && (
          <CustomerManagerView 
             customers={customers}
             markets={markets}
             batteries={batteries}
             onImport={handleImport} 
             onAdd={handleAddCustomer}
             onDeleteCustomer={handleDeleteCustomer}
             onDeleteMarket={handleDeleteMarketCustomers}
             onAddMarket={handleAddMarket}
             onRemoveMarketDef={handleRemoveMarketDefinition}
             onFullRestore={handleFullRestore}
          />
        )}
      </div>

      {/* --- OVERLAYS --- */}

      {/* Give Battery Overlay: GRID SELECTION */}
      {interactingCustomer && operationMode === 'give' && (
        <BatteryGridOverlay 
          customer={interactingCustomer}
          batteries={batteries}
          onConfirm={handleGiveMultiple}
          onClose={() => setInteractingCustomer(null)}
        />
      )}

      {/* Return Battery Overlay: SELECTABLE LIST */}
      {interactingCustomer && operationMode === 'return' && (
        <ReturnConfirmOverlay 
          customer={interactingCustomer}
          onConfirm={handleReturn}
          onClose={() => setInteractingCustomer(null)}
        />
      )}

      {/* Battery Finder (Theft/Loss Check) */}
      {showSearch && (
        <BatteryFinder 
          batteries={batteries}
          customers={customers}
          onClose={() => setShowSearch(false)}
        />
      )}

    </div>
  );
};

// --- View: Home Dashboard ---

const HomeView = ({ onNavigateMarket, onNavigateInventory, onNavigateCustomers, stats }: any) => {
    return (
        <div className="p-4 flex flex-col gap-4 h-full overflow-y-auto">
            {/* Stats Card */}
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-neutral-900 rounded-xl p-3 border border-neutral-800">
                    <div className="text-neutral-500 text-xs font-bold uppercase tracking-wider mb-1">Rented Out</div>
                    <div className="text-3xl font-black text-white">{stats.batteriesRented}</div>
                    <div className="text-neutral-600 text-xs mt-1">of {stats.batteriesTotal} Batteries</div>
                </div>
                <div className="bg-neutral-900 rounded-xl p-3 border border-neutral-800">
                    <div className="text-neutral-500 text-xs font-bold uppercase tracking-wider mb-1">Total Customers</div>
                    <div className="text-3xl font-black text-white">{stats.customers}</div>
                    <div className="text-neutral-600 text-xs mt-1">Registered</div>
                </div>
            </div>

            <div className="h-px bg-neutral-800 my-1"></div>

            {/* Main Actions */}
            <div className="flex flex-col gap-3 flex-1">
                <button 
                    onClick={() => onNavigateMarket('give')}
                    className="flex-1 bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl flex items-center justify-between p-6 shadow-lg shadow-blue-900/20 active:scale-[0.98] transition-transform"
                >
                    <div className="flex flex-col items-start">
                        <span className="text-blue-200 font-bold uppercase tracking-widest text-sm">Operation</span>
                        <span className="text-4xl font-black text-white">GIVE</span>
                    </div>
                    <div className="w-16 h-16 bg-blue-500/30 rounded-full flex items-center justify-center text-white">
                        <Zap size={32} fill="currentColor" />
                    </div>
                </button>

                <button 
                    onClick={() => onNavigateMarket('return')}
                    className="flex-1 bg-gradient-to-br from-orange-600 to-orange-800 rounded-2xl flex items-center justify-between p-6 shadow-lg shadow-orange-900/20 active:scale-[0.98] transition-transform"
                >
                    <div className="flex flex-col items-start">
                        <span className="text-orange-200 font-bold uppercase tracking-widest text-sm">Operation</span>
                        <span className="text-4xl font-black text-white">COLLECT</span>
                    </div>
                    <div className="w-16 h-16 bg-orange-500/30 rounded-full flex items-center justify-center text-white">
                        <RotateCcw size={32} />
                    </div>
                </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-auto pt-4">
                <button 
                    onClick={onNavigateInventory}
                    className="bg-neutral-800 p-4 rounded-xl flex flex-col items-center justify-center gap-2 active:bg-neutral-700 transition-colors"
                >
                    <LayoutGrid size={24} className="text-neutral-400" />
                    <span className="font-bold text-neutral-300">Inventory</span>
                </button>
                <button 
                    onClick={onNavigateCustomers}
                    className="bg-neutral-800 p-4 rounded-xl flex flex-col items-center justify-center gap-2 active:bg-neutral-700 transition-colors"
                >
                    <Users size={24} className="text-neutral-400" />
                    <span className="font-bold text-neutral-300">Customers</span>
                </button>
            </div>
        </div>
    );
};

// --- View: Inventory Overview with Tap-to-Delete ---

const InventoryView = ({ batteries, customers, onBulkAdd, onBulkColorUpdate, onBulkDelete, onDeleteSpecific }: any) => {
    const [filter, setFilter] = useState<'all' | 'rented'>('all');
    const [showManage, setShowManage] = useState(false);
    const [isDeleteMode, setIsDeleteMode] = useState(false);
    const [selectedForDelete, setSelectedForDelete] = useState<Set<string>>(new Set());
    
    const total = batteries.length;
    const rented = batteries.filter((b: BatteryItem) => b.status === 'rented').length;
    const available = total - rented;

    const visibleBatteries = batteries.filter((b: BatteryItem) => {
        if (filter === 'rented') return b.status === 'rented';
        return true;
    });

    const toggleDeleteSelection = (id: string) => {
        const next = new Set(selectedForDelete);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelectedForDelete(next);
    };

    const executeDelete = () => {
        onDeleteSpecific(Array.from(selectedForDelete));
        setIsDeleteMode(false);
        setSelectedForDelete(new Set());
    };

    return (
        <div className="flex flex-col h-full bg-black relative">
            {/* Filter Tabs & Tools */}
            <div className="flex p-2 gap-2 bg-neutral-900 border-b border-neutral-800 items-center">
                {!isDeleteMode ? (
                    <>
                        <button 
                            onClick={() => setFilter('all')}
                            className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase ${filter === 'all' ? 'bg-neutral-700 text-white' : 'text-neutral-500'}`}
                        >
                            All ({total})
                        </button>
                        <button 
                            onClick={() => setFilter('rented')}
                            className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase ${filter === 'rented' ? 'bg-red-900/40 text-red-400' : 'text-neutral-500'}`}
                        >
                            Rented ({rented})
                        </button>
                        <button 
                            onClick={() => setIsDeleteMode(true)}
                            className="w-10 h-10 bg-neutral-800 rounded-lg flex items-center justify-center text-neutral-400 hover:text-red-400 transition-colors"
                        >
                            <Trash2 size={18} />
                        </button>
                        <button 
                            onClick={() => setShowManage(true)}
                            className="w-10 h-10 bg-neutral-800 rounded-lg flex items-center justify-center text-neutral-400 hover:text-white"
                        >
                            <Settings size={18} />
                        </button>
                    </>
                ) : (
                    <div className="flex-1 flex items-center justify-between px-2">
                        <span className="font-bold text-red-500 animate-pulse">DELETE MODE</span>
                        <button 
                            onClick={() => {
                                setIsDeleteMode(false);
                                setSelectedForDelete(new Set());
                            }} 
                            className="bg-neutral-800 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase"
                        >
                            Cancel
                        </button>
                    </div>
                )}
            </div>

            {/* Grid */}
            <div className={`flex-1 overflow-y-auto p-2 ${isDeleteMode ? 'bg-red-950/10' : ''}`}>
                {visibleBatteries.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full text-neutral-500 p-8 text-center opacity-60">
                        <Battery size={48} className="mb-4 text-neutral-700"/>
                        <p className="text-sm font-bold">No batteries found.</p>
                        <p className="text-xs">Tap the Settings icon to add inventory.</p>
                    </div>
                )}

                <div className="grid grid-cols-8 gap-1 pb-24">
                    {visibleBatteries.map((b: BatteryItem) => {
                         let bgClass = "bg-neutral-900 border-neutral-800";
                         let textClass = "text-neutral-400";
                         const physicalColor = b.color || '#333';
                         const isRented = b.status === 'rented';
                         const isSelectedForDelete = selectedForDelete.has(b.id);
                         
                         if (isDeleteMode) {
                            if (isSelectedForDelete) {
                                bgClass = "bg-red-600 border-red-500 z-10 scale-95";
                                textClass = "text-white";
                            } else {
                                bgClass = "bg-neutral-900/50 border-neutral-800 opacity-50";
                            }
                         } else {
                            if (isRented) {
                                bgClass = "bg-red-950 border-red-900";
                                textClass = "text-red-500";
                            } else {
                                textClass = "text-green-500";
                            }
                         }

                         return (
                            <div 
                                key={b.id} 
                                onClick={() => isDeleteMode && toggleDeleteSelection(b.id)}
                                className={`aspect-square rounded border relative flex flex-col items-center justify-center transition-all ${bgClass}`}
                            >
                                {!isRented && !isSelectedForDelete && (
                                    <div className="absolute top-1 right-1 w-2 h-2 rounded-full shadow-sm ring-1 ring-black/50" style={{ backgroundColor: physicalColor }}></div>
                                )}
                                <span className={`font-mono font-bold text-[10px] break-all leading-tight text-center ${textClass}`}>{b.id}</span>
                                {b.assignedTo && !isDeleteMode && <span className="text-[8px] opacity-70 leading-none mt-0.5 text-white">{b.assignedTo}</span>}
                                {isDeleteMode && isSelectedForDelete && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-red-600/50">
                                        <X size={16} className="text-white" strokeWidth={4} />
                                    </div>
                                )}
                            </div>
                         );
                    })}
                </div>
            </div>
            
            {!isDeleteMode && (
                <div className="p-3 bg-neutral-900 text-center text-xs text-neutral-500">
                    {available} Available &bull; {rented} Rented
                </div>
            )}

            {isDeleteMode && selectedForDelete.size > 0 && (
                <div className="absolute bottom-6 left-4 right-4 animate-in slide-in-from-bottom">
                    <button 
                        onClick={executeDelete}
                        className="w-full bg-red-600 text-white py-3 rounded-xl font-black text-lg uppercase shadow-xl shadow-red-900/50 flex items-center justify-center gap-2"
                    >
                        <Trash2 size={24} /> Delete ({selectedForDelete.size})
                    </button>
                </div>
            )}

            {showManage && (
                <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-neutral-900 w-full max-w-sm rounded-2xl border border-neutral-800 p-5 shadow-2xl animate-in fade-in zoom-in-95">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2"><Settings size={20}/> Bulk Manage</h2>
                            <button onClick={() => setShowManage(false)} className="bg-neutral-800 p-2 rounded-full text-neutral-400"><X size={20}/></button>
                        </div>
                        <BulkManageForm onAdd={onBulkAdd} onColorUpdate={onBulkColorUpdate} onDelete={onBulkDelete} />
                    </div>
                </div>
            )}
        </div>
    )
}

const BulkManageForm = ({ onAdd, onColorUpdate, onDelete }: any) => {
    const [prefix, setPrefix] = useState('');
    const [start, setStart] = useState('');
    const [end, setEnd] = useState('');
    const [selectedColor, setSelectedColor] = useState(COLORS[0].value);
    const [customColor, setCustomColor] = useState('#ffffff');
    const [isCustomColor, setIsCustomColor] = useState(false);

    const getValues = () => {
        const s = parseInt(start);
        const e = parseInt(end);
        if (isNaN(s) || isNaN(e)) return null;
        return { p: prefix.trim(), s, e };
    }

    const finalColor = isCustomColor ? customColor : selectedColor;

    return (
        <div className="flex flex-col gap-4">
            <div>
                 <label className="text-neutral-500 text-xs font-bold uppercase mb-2 block flex justify-between">
                    <span>Series Color</span>
                    <label className="flex items-center gap-1 text-[10px] text-blue-400 cursor-pointer">
                        <input type="checkbox" checked={isCustomColor} onChange={(e) => setIsCustomColor(e.target.checked)} className="accent-blue-500"/> Custom
                    </label>
                 </label>
                 {!isCustomColor ? (
                    <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
                        {COLORS.map(c => (
                            <button 
                                key={c.value}
                                onClick={() => setSelectedColor(c.value)}
                                className={`w-8 h-8 rounded-full border-2 shrink-0 ${selectedColor === c.value ? 'border-white scale-110' : 'border-transparent'}`}
                                style={{ backgroundColor: c.value }}
                                title={c.name}
                            />
                        ))}
                    </div>
                 ) : (
                    <div className="flex gap-2 items-center">
                        <input 
                            type="color" 
                            value={customColor} 
                            onChange={(e) => setCustomColor(e.target.value)}
                            className="h-10 w-full bg-neutral-800 rounded cursor-pointer"
                        />
                    </div>
                 )}
            </div>

            <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">
                     <label className="text-neutral-500 text-xs font-bold uppercase mb-1 block">Prefix</label>
                     <input 
                        type="text" 
                        className="w-full bg-black border border-neutral-700 rounded-lg p-3 text-white font-mono text-center font-bold text-sm uppercase"
                        placeholder="DS"
                        value={prefix}
                        onChange={e => setPrefix(e.target.value)}
                    />
                </div>
                <div className="col-span-1">
                    <label className="text-neutral-500 text-xs font-bold uppercase mb-1 block">Start</label>
                    <input 
                        type="number" 
                        className="w-full bg-black border border-neutral-700 rounded-lg p-3 text-white font-mono text-center font-bold text-lg"
                        placeholder="1"
                        value={start}
                        onChange={e => setStart(e.target.value)}
                    />
                </div>
                <div className="col-span-1">
                    <label className="text-neutral-500 text-xs font-bold uppercase mb-1 block">End</label>
                    <input 
                        type="number" 
                        className="w-full bg-black border border-neutral-700 rounded-lg p-3 text-white font-mono text-center font-bold text-lg"
                        placeholder="100"
                        value={end}
                        onChange={e => setEnd(e.target.value)}
                    />
                </div>
            </div>

            <div className="h-px bg-neutral-800 my-2"></div>

            <button 
                onClick={() => {
                    const v = getValues();
                    if(v) onAdd(v.p, v.s, v.e, finalColor);
                }}
                className="bg-neutral-800 hover:bg-neutral-700 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2"
            >
                <PlusSquare size={20} className="text-green-500" /> Add Range
            </button>
            <button 
                onClick={() => {
                    const v = getValues();
                    if(v) onColorUpdate(v.p, v.s, v.e, finalColor);
                }}
                className="bg-neutral-800 hover:bg-neutral-700 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2"
            >
                <Palette size={20} className="text-blue-500" style={{ color: finalColor }} /> Set Color
            </button>
            <button 
                onClick={() => {
                    const v = getValues();
                    if(v) onDelete(v.p, v.s, v.e);
                }}
                className="bg-neutral-800 hover:bg-neutral-700 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2"
            >
                <Trash2 size={20} className="text-red-500" /> Delete Range
            </button>
        </div>
    )
}

// --- View: Street View ---

const MarketStreetView = ({ customers, markets, selectedMarket, operationMode, setOperationMode, onSelectCustomer }: any) => {
  const marketCustomers = useMemo(() => {
    return customers
      .filter((c: Customer) => c.market.toLowerCase().includes(selectedMarket.toLowerCase()) || c.market === 'Daily')
      .sort((a: Customer, b: Customer) => {
         const numA = parseInt(a.serialNo.replace(/\D/g, '')) || 0;
         const numB = parseInt(b.serialNo.replace(/\D/g, '')) || 0;
         return numA - numB;
      });
  }, [customers, selectedMarket]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex h-10 border-b border-neutral-800 bg-neutral-900 shrink-0">
        <button 
          onClick={() => setOperationMode('give')}
          className={`flex-1 flex items-center justify-center gap-2 transition-colors ${
            operationMode === 'give' ? 'bg-blue-600 text-white' : 'bg-neutral-900 text-neutral-500'
          }`}
        >
          <span className="font-black uppercase tracking-widest text-[10px]">GIVE MODE</span>
        </button>
        <button 
          onClick={() => setOperationMode('return')}
          className={`flex-1 flex items-center justify-center gap-2 transition-colors ${
            operationMode === 'return' ? 'bg-orange-600 text-white' : 'bg-neutral-900 text-neutral-500'
          }`}
        >
          <span className="font-black uppercase tracking-widest text-[10px]">COLLECT MODE</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pb-20 bg-black">
        {marketCustomers.length === 0 && (
            <div className="flex flex-col items-center justify-center h-48 text-neutral-500 opacity-60">
                 <p className="text-sm font-bold">No customers in this market.</p>
                 <p className="text-xs">Add them in the Customers tab.</p>
            </div>
        )}

        {marketCustomers.map((c: Customer) => {
          const batteryCount = c.currentBatteryIds ? c.currentBatteryIds.length : 0;
          const hasBattery = batteryCount > 0;
          let rowClass = "border-neutral-900";
          let serialColor = "text-neutral-600";
          let nameColor = "text-neutral-500";
          
          if (operationMode === 'give') {
              if (hasBattery) {
                  rowClass = "bg-neutral-900/40 border-l-2 border-transparent";
                  serialColor = "text-neutral-700";
                  nameColor = "text-neutral-600";
              } else {
                  rowClass = "bg-neutral-900 border-l-4 border-blue-500";
                  serialColor = "text-white";
                  nameColor = "text-blue-100";
              }
          } else {
              if (hasBattery) {
                  rowClass = "bg-neutral-800 border-l-4 border-orange-500";
                  serialColor = "text-white";
                  nameColor = "text-orange-100";
              } else {
                   rowClass = "bg-neutral-900/20 opacity-30 grayscale";
              }
          }

          return (
            <div 
              key={c.serialNo}
              onClick={() => onSelectCustomer(c)}
              className={`h-12 flex items-center border-b transition-all active:bg-neutral-700 ${rowClass}`}
            >
              <div className="w-10 flex items-center justify-center h-full border-r border-white/5 shrink-0">
                <span className={`text-base font-black font-mono tracking-tighter ${serialColor}`}>{c.serialNo}</span>
              </div>
              <div className="flex-1 px-3 overflow-hidden whitespace-nowrap text-ellipsis">
                <div className={`text-sm font-bold leading-none ${nameColor}`}>{c.name}</div>
              </div>
              <div className="w-12 flex items-center justify-center shrink-0">
                 {hasBattery ? (
                     <div className="bg-neutral-700 text-yellow-500 px-1.5 py-0.5 rounded text-[10px] font-black font-mono border border-neutral-600">
                        {batteryCount}x
                     </div>
                 ) : (
                     operationMode === 'give' && <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                 )}
              </div>
            </div>
          );
        })}
        {marketCustomers.length > 0 && <div className="h-40 flex items-center justify-center text-neutral-800 text-xs uppercase font-bold tracking-widest">End of List</div>}
      </div>
    </div>
  );
};

// --- Overlay: Battery Grid Selection with Color Filter & Automation ---

const BatteryGridOverlay = ({ customer, batteries, onConfirm, onClose }: any) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filterColor, setFilterColor] = useState<string | null>(null);

  // Derive unique colors from available batteries
  const availableColors = useMemo(() => {
    const colors = new Set<string>();
    batteries.forEach((b: BatteryItem) => {
       if (b.status === 'available' && b.color) colors.add(b.color);
    });
    return Array.from(colors);
  }, [batteries]);
  
  const visibleBatteries = useMemo(() => {
      let filtered = batteries.filter((b: BatteryItem) => {
         const isAvailable = b.status === 'available';
         const isSelected = selectedIds.includes(b.id);
         const matchesColor = filterColor ? b.color === filterColor : true;
         // Show if (Available AND ColorMatch) OR (AlreadySelected)
         return (isAvailable && matchesColor) || isSelected;
      });

      // Optional: Sort by color if no filter selected, just to group them nicely
      if (!filterColor) {
          filtered = filtered.sort((a, b) => {
              if (a.color === b.color) return smartSortBatteries(a, b);
              return (a.color || '').localeCompare(b.color || '');
          });
      }

      return filtered;
  }, [batteries, selectedIds, filterColor]);

  const toggleSelection = (id: string) => {
    if (selectedIds.includes(id)) setSelectedIds(prev => prev.filter(x => x !== id));
    else setSelectedIds(prev => [...prev, id]);
  };

  const autoSelect = (count: number) => {
      const candidates = visibleBatteries
         .filter((b: BatteryItem) => b.status === 'available' && !selectedIds.includes(b.id))
         .slice(0, count)
         .map((b: BatteryItem) => b.id);
      
      setSelectedIds(prev => [...prev, ...candidates]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-900 flex flex-col animate-in slide-in-from-bottom duration-200">
      {/* Header */}
      <div className="flex justify-between items-center p-2 bg-neutral-800 border-b border-neutral-700 shadow-md shrink-0">
        <div className="flex items-center gap-2">
           <span className="bg-blue-600 text-white px-2 py-0.5 rounded text-xs font-bold">{customer.serialNo}</span>
           <span className="text-white font-bold truncate max-w-[150px]">{customer.name}</span>
        </div>
        <button onClick={onClose} className="bg-neutral-700 w-8 h-8 flex items-center justify-center rounded-full text-white"><X size={16}/></button>
      </div>

      {/* Tools: Color Filter & Automation */}
      <div className="bg-neutral-900 border-b border-neutral-800 flex flex-col">
         {/* Automation Bar */}
         <div className="flex items-center gap-2 p-2 overflow-x-auto hide-scrollbar border-b border-neutral-800 bg-neutral-950/50">
             <div className="text-[10px] text-neutral-500 font-bold uppercase mr-2 flex items-center gap-1"><Wand2 size={12}/> Auto Pick</div>
             {[1, 2, 5, 10].map(num => (
                 <button 
                    key={num} 
                    onClick={() => autoSelect(num)}
                    className="px-3 py-1 bg-neutral-800 border border-neutral-700 rounded-md text-xs font-bold text-blue-400 hover:bg-neutral-700 active:bg-blue-900 active:border-blue-500 transition-colors whitespace-nowrap"
                 >
                    +{num}
                 </button>
             ))}
         </div>
         
         {/* Color Filter Bar */}
         {availableColors.length > 0 && (
             <div className="flex items-center gap-2 p-2 overflow-x-auto hide-scrollbar">
                <div className="text-[10px] text-neutral-500 font-bold uppercase mr-2 flex items-center gap-1"><Filter size={12}/> Series</div>
                <button 
                    onClick={() => setFilterColor(null)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase border ${!filterColor ? 'bg-white text-black border-white' : 'bg-transparent text-neutral-500 border-neutral-700'}`}
                >
                    All
                </button>
                {availableColors.map(c => (
                    <button
                        key={c}
                        onClick={() => setFilterColor(c === filterColor ? null : c)}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${filterColor === c ? 'scale-125 border-white shadow-glow' : 'border-transparent opacity-70'}`}
                        style={{ backgroundColor: c }}
                    />
                ))}
             </div>
         )}
      </div>

      {/* Helper Text */}
      <div className="bg-neutral-900 px-2 py-1 flex justify-between items-center text-xs border-b border-neutral-800">
         <span className="text-neutral-500">Tap available batteries</span>
         <span className="font-bold text-blue-400">{selectedIds.length} Picked</span>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-1 bg-black">
        <div className="grid grid-cols-8 gap-1 pb-32">
          {visibleBatteries.map((b: BatteryItem) => {
            const isSelected = selectedIds.includes(b.id);
            const physicalColor = b.color || '#333';
            let bgClass = "bg-neutral-800 border-neutral-800";
            if (b.status === 'available' && !isSelected) bgClass = "bg-neutral-900 border-neutral-800"; 
            if (isSelected) bgClass = "bg-blue-600 border-blue-400 shadow z-10 scale-105";

            return (
              <button
                key={b.id}
                onClick={() => toggleSelection(b.id)}
                className={`aspect-square rounded flex flex-col items-center justify-center transition-all duration-75 relative overflow-hidden ${bgClass}`}
              >
                {!isSelected && (
                     <div className="absolute top-0 inset-x-0 h-1" style={{ backgroundColor: physicalColor }}></div>
                )}
                <span className={`font-bold font-mono ${isSelected ? 'text-sm text-white' : 'text-[10px] text-neutral-400'}`}>{b.id}</span>
              </button>
            )
          })}
        </div>
      </div>

      {selectedIds.length > 0 && (
          <div className="absolute bottom-4 left-4 right-4">
            <button 
              onClick={() => onConfirm(selectedIds)}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-black text-lg uppercase shadow-xl shadow-blue-900/50 flex items-center justify-center gap-2"
            >
              Confirm ({selectedIds.length}) <Check size={20} strokeWidth={4} />
            </button>
          </div>
      )}
    </div>
  );
};

// --- Overlay 2: Return Confirmation ---
const ReturnConfirmOverlay = ({ customer, onConfirm, onClose }: any) => {
  const [idsToReturn, setIdsToReturn] = useState<string[]>(customer.currentBatteryIds || []);

  const toggleReturnId = (id: string) => {
      if (idsToReturn.includes(id)) setIdsToReturn(prev => prev.filter(x => x !== id));
      else setIdsToReturn(prev => [...prev, id]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-end">
      <div className="bg-neutral-900 rounded-t-2xl border-t border-neutral-800 overflow-hidden animate-in slide-in-from-bottom">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
                 <div className="text-orange-500 font-bold uppercase tracking-widest text-xs">Collect From</div>
                 <div className="text-xl font-black text-white">{customer.serialNo} <span className="font-normal text-neutral-400 text-lg"> {customer.name}</span></div>
            </div>
            <button onClick={onClose} className="p-2 bg-neutral-800 rounded-full"><X size={20}/></button>
          </div>
          
          <div className="bg-neutral-800 rounded-lg p-3 mb-4">
             <div className="flex justify-between items-center mb-2">
                 <div className="text-neutral-500 text-xs uppercase font-bold">Select Items to Return</div>
                 {idsToReturn.length < customer.currentBatteryIds.length && (
                    <div className="text-xs text-yellow-500 font-bold">Partial Return</div>
                 )}
             </div>
             <div className="grid grid-cols-4 gap-2">
                {customer.currentBatteryIds.map((id: string) => {
                    const isReturning = idsToReturn.includes(id);
                    return (
                        <button 
                            key={id} 
                            onClick={() => toggleReturnId(id)}
                            className={`relative py-3 rounded-lg font-mono font-bold text-lg border flex items-center justify-center gap-2 ${isReturning ? 'bg-orange-600 text-white border-orange-500 shadow-lg' : 'bg-neutral-900 text-neutral-600 border-neutral-700 grayscale opacity-60'}`}
                        >
                            {isReturning ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                            {id}
                        </button>
                    )
                })}
             </div>
          </div>

          <button 
            onClick={() => onConfirm(idsToReturn)}
            disabled={idsToReturn.length === 0}
            className={`w-full py-4 rounded-xl font-black text-xl uppercase shadow-lg transition-all flex items-center justify-center gap-2 ${idsToReturn.length === 0 ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed' : 'bg-orange-600 text-white shadow-orange-900/50 active:scale-95'}`}
          >
            <Check size={24} strokeWidth={4} /> Confirm ({idsToReturn.length})
          </button>
        </div>
      </div>
    </div>
  );
};

// --- View: Customer Manager (Tabs: Manage, Add, Import, Markets) ---

const CustomerManagerView = ({ customers, markets, batteries, onImport, onAdd, onDeleteCustomer, onDeleteMarket, onAddMarket, onRemoveMarketDef, onFullRestore }: any) => {
  const [tab, setTab] = useState<'manage' | 'add' | 'import' | 'markets' | 'backup'>('manage');
  const [autoShift, setAutoShift] = useState(false); // Local preference for this session

  return (
      <div className="flex flex-col h-full bg-black">
          {/* Tabs */}
          <div className="flex p-2 gap-2 bg-neutral-900 border-b border-neutral-800 overflow-x-auto hide-scrollbar">
              <button onClick={() => setTab('manage')} className={`flex-1 py-3 rounded-lg text-xs font-bold uppercase flex items-center justify-center gap-2 min-w-[100px] ${tab === 'manage' ? 'bg-neutral-700 text-white' : 'text-neutral-500'}`}>
                  <Users size={16}/> Manage
              </button>
              <button onClick={() => setTab('add')} className={`flex-1 py-3 rounded-lg text-xs font-bold uppercase flex items-center justify-center gap-2 min-w-[100px] ${tab === 'add' ? 'bg-blue-900/30 text-blue-400' : 'text-neutral-500'}`}>
                  <UserPlus size={16}/> Add New
              </button>
              <button onClick={() => setTab('import')} className={`flex-1 py-3 rounded-lg text-xs font-bold uppercase flex items-center justify-center gap-2 min-w-[100px] ${tab === 'import' ? 'bg-neutral-800 text-neutral-300' : 'text-neutral-500'}`}>
                  <FileSpreadsheet size={16}/> Import
              </button>
              <button onClick={() => setTab('markets')} className={`flex-1 py-3 rounded-lg text-xs font-bold uppercase flex items-center justify-center gap-2 min-w-[100px] ${tab === 'markets' ? 'bg-neutral-800 text-yellow-500' : 'text-neutral-500'}`}>
                  <MapPin size={16}/> Markets
              </button>
              <button onClick={() => setTab('backup')} className={`flex-1 py-3 rounded-lg text-xs font-bold uppercase flex items-center justify-center gap-2 min-w-[100px] ${tab === 'backup' ? 'bg-neutral-800 text-green-500' : 'text-neutral-500'}`}>
                  <Save size={16}/> System
              </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
              {tab === 'manage' && (
                  <div className="flex flex-col gap-4">
                     {/* Toggle for Auto Shift */}
                     <div className={`p-3 rounded-lg border flex items-center justify-between ${autoShift ? 'bg-red-900/20 border-red-500/50' : 'bg-neutral-900 border-neutral-800'}`}>
                         <div className="flex items-center gap-2">
                             <div className={`w-8 h-8 rounded flex items-center justify-center ${autoShift ? 'bg-red-500 text-white' : 'bg-neutral-800 text-neutral-500'}`}>
                                 <ArrowDownToLine size={18} />
                             </div>
                             <div>
                                 <div className={`text-sm font-bold ${autoShift ? 'text-red-400' : 'text-white'}`}>Auto-Shift Sequence</div>
                                 <div className="text-[10px] text-neutral-500">Renumber subsequent customers on delete</div>
                             </div>
                         </div>
                         <button 
                            onClick={() => setAutoShift(!autoShift)}
                            className={`w-12 h-6 rounded-full relative transition-colors ${autoShift ? 'bg-red-500' : 'bg-neutral-700'}`}
                         >
                             <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${autoShift ? 'left-7' : 'left-1'}`}></div>
                         </button>
                     </div>

                     <MarketGroupedList 
                        customers={customers} 
                        markets={markets}
                        onDeleteCustomer={(serial: string) => onDeleteCustomer(serial, autoShift)} 
                        onDeleteMarket={onDeleteMarket} 
                    />
                  </div>
              )}
              {tab === 'add' && (
                  <AddCustomerForm 
                      onAdd={onAdd} 
                      existingCustomers={customers} 
                      markets={markets}
                      onSuccess={() => setTab('manage')}
                      onQuickAddMarket={onAddMarket}
                  />
              )}
              {tab === 'import' && (
                  <ImportForm onImport={onImport} />
              )}
              {tab === 'markets' && (
                  <MarketManager 
                      markets={markets}
                      onAdd={onAddMarket}
                      onRemove={onRemoveMarketDef}
                  />
              )}
              {tab === 'backup' && (
                  <BackupManager 
                      data={{customers, batteries, markets}}
                      onRestore={onFullRestore}
                  />
              )}
          </div>
      </div>
  )
}

const BackupManager = ({ data, onRestore }: any) => {
    const handleDownload = () => {
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const href = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = href;
        link.download = `battery-manager-backup-${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const parsed = JSON.parse(ev.target?.result as string);
                if (confirm("This will overwrite all current data with the backup. Continue?")) {
                    onRestore(parsed);
                }
            } catch (err) {
                alert("Failed to parse backup file");
            }
        };
        reader.readAsText(file);
    };

    return (
        <div className="flex flex-col gap-4">
             <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
                 <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2"><Download size={20}/> Export System Data</h3>
                 <p className="text-xs text-neutral-500 mb-4">
                     Save a full backup of your customers, batteries, and market settings. Share this file with partners to sync data.
                 </p>
                 <button 
                    onClick={handleDownload}
                    className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2"
                 >
                     Download Backup File
                 </button>
             </div>

             <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
                 <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2"><Upload size={20}/> Restore System Data</h3>
                 <p className="text-xs text-neutral-500 mb-4">
                     Upload a backup file to restore your system. 
                     <span className="text-red-400 font-bold"> Warning: This will replace all current data.</span>
                 </p>
                 <label className="w-full bg-neutral-800 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer border border-neutral-700 hover:bg-neutral-700">
                     <FileJson size={20} />
                     Select Backup File
                     <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
                 </label>
             </div>
        </div>
    )
}

const MarketManager = ({ markets, onAdd, onRemove }: any) => {
    const [newMarket, setNewMarket] = useState('');
    
    return (
        <div className="flex flex-col gap-4">
            <div className="bg-neutral-900 p-4 rounded-xl border border-neutral-800">
                <label className="text-neutral-500 text-xs font-bold uppercase mb-2 block">Add New Market</label>
                <div className="flex gap-2">
                    <input 
                        type="text" 
                        value={newMarket} 
                        onChange={e => setNewMarket(e.target.value)}
                        placeholder="e.g. Monday Market"
                        className="flex-1 bg-black border border-neutral-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                    />
                    <button 
                        onClick={() => {
                            if(newMarket.trim()) {
                                onAdd(newMarket.trim());
                                setNewMarket('');
                            }
                        }}
                        className="bg-blue-600 text-white font-bold px-4 rounded-lg flex items-center justify-center"
                    >
                        <Plus size={24} />
                    </button>
                </div>
            </div>

            <div className="bg-neutral-900 p-4 rounded-xl border border-neutral-800">
                <h3 className="font-bold text-white mb-4">Existing Markets</h3>
                <div className="flex flex-col gap-2">
                    {markets.map((m: string) => (
                        <div key={m} className="flex justify-between items-center p-3 bg-black rounded-lg border border-neutral-800">
                            <span className="font-bold text-neutral-300">{m}</span>
                            <button 
                                onClick={() => onRemove(m)}
                                className="p-2 text-neutral-600 hover:text-red-500 transition-colors"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

const MarketGroupedList = ({ customers, markets, onDeleteCustomer, onDeleteMarket }: any) => {
    // Group by market based on available markets
    const grouped = useMemo(() => {
        const g: Record<string, Customer[]> = {};
        markets.forEach((m: string) => g[m] = []);
        // Also catch customers in deleted/unknown markets under "Other"
        g['Other'] = [];
        
        customers.forEach((c: Customer) => {
            if (g[c.market]) {
                g[c.market].push(c);
            } else {
                g['Other'].push(c);
            }
        });
        return g;
    }, [customers, markets]);

    return (
        <div className="flex flex-col gap-4">
            {Object.keys(grouped).map(market => {
                const list = grouped[market];
                if (list.length === 0 && market === 'Other') return null; // Hide empty Other
                if (list.length === 0) return null; // Hide empty markets in list view to reduce clutter
                
                return (
                    <div key={market} className="bg-neutral-900 rounded-xl border border-neutral-800 overflow-hidden">
                        <div className="p-4 flex justify-between items-center bg-neutral-800">
                            <div>
                                <h3 className="font-bold text-white text-lg">{market}</h3>
                                <div className="text-xs text-neutral-500">{list.length} Customers</div>
                            </div>
                            <button 
                                onClick={() => onDeleteMarket(market)}
                                className="bg-red-900/20 hover:bg-red-900/40 text-red-500 p-2 rounded-lg transition-colors"
                                title="Delete all customers in this market"
                            >
                                <Trash2 size={20} />
                            </button>
                        </div>
                        {/* Expandable list could go here, but for now just summary or top 5 */}
                        <div className="p-2">
                             {list.slice(0, 5).map(c => (
                                 <div key={c.serialNo} className="flex justify-between items-center p-2 border-b border-neutral-800 last:border-0 text-sm">
                                     <span className="text-neutral-400 font-mono w-10">{c.serialNo}</span>
                                     <span className="text-white truncate flex-1">{c.name}</span>
                                     <button onClick={() => onDeleteCustomer(c.serialNo)} className="text-neutral-600 hover:text-red-500"><X size={16}/></button>
                                 </div>
                             ))}
                             {list.length > 5 && <div className="p-2 text-center text-xs text-neutral-500">+{list.length - 5} more...</div>}
                        </div>
                    </div>
                )
            })}
            
            {customers.length === 0 && (
                <div className="text-center text-neutral-500 py-10">
                    <p className="text-sm font-bold">No customers found.</p>
                </div>
            )}
        </div>
    )
}

const AddCustomerForm = ({ onAdd, existingCustomers, markets, onSuccess, onQuickAddMarket }: any) => {
    // Auto suggest serial logic (Fill Gaps)
    const suggestedSerial = useMemo(() => {
        const existingInts = new Set(existingCustomers.map((c: Customer) => parseInt(c.serialNo)).filter((n: number) => !isNaN(n)));
        let i = 1;
        while (existingInts.has(i)) i++;
        return i.toString();
    }, [existingCustomers]);

    const [serial, setSerial] = useState(suggestedSerial);
    const [name, setName] = useState('');
    const [mobile, setMobile] = useState('');
    const [market, setMarket] = useState(markets[0] || 'Daily');
    
    // Update serial when suggestion changes (e.g. after add)
    useEffect(() => {
        setSerial(suggestedSerial);
    }, [suggestedSerial]);

    // Ensure market valid
    useEffect(() => {
        if (!markets.includes(market) && markets.length > 0) setMarket(markets[0]);
    }, [markets]);

    const handleSubmit = () => {
        if (!serial || !name) {
            alert("Serial and Name are required");
            return;
        }
        onAdd({
            serialNo: serial,
            name,
            mobile,
            market,
            currentBatteryIds: []
        });
        
        // Fields will reset via suggestedSerial change or explicit clear
        setName('');
        setMobile('');
        onSuccess();
    };

    const handleQuickAddMarket = () => {
        const newM = window.prompt("Enter new Market Name:");
        if (newM && onQuickAddMarket) {
            onQuickAddMarket(newM);
            // Optionally select it immediately if added successfully
            // But we need to wait for parent state update. 
            // For now, user will see it appear in grid.
        }
    };

    const isAutoFilled = serial === suggestedSerial;

    return (
        <div className="flex flex-col gap-4">
             <div className="bg-neutral-900 p-4 rounded-xl border border-neutral-800">
                 <div className="flex justify-between items-end mb-1">
                    <label className="text-neutral-500 text-xs font-bold uppercase block">Serial Number</label>
                    {isAutoFilled && <span className="text-[10px] text-blue-400 flex items-center gap-1"><Wand2 size={10}/> Smart Auto-Fill</span>}
                 </div>
                 <input 
                    type="text" 
                    value={serial} 
                    onChange={e => setSerial(e.target.value)}
                    className="w-full bg-black border border-neutral-700 rounded-lg p-3 text-white font-mono text-xl font-bold mb-4 focus:border-blue-500 outline-none"
                />

                 <label className="text-neutral-500 text-xs font-bold uppercase mb-1 block">Customer Name</label>
                 <input 
                    type="text" 
                    value={name} 
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. John's Shop"
                    className="w-full bg-black border border-neutral-700 rounded-lg p-3 text-white mb-4 focus:border-blue-500 outline-none"
                    autoFocus
                />
                
                <label className="text-neutral-500 text-xs font-bold uppercase mb-1 block">Mobile (Optional)</label>
                 <input 
                    type="tel" 
                    value={mobile} 
                    onChange={e => setMobile(e.target.value)}
                    className="w-full bg-black border border-neutral-700 rounded-lg p-3 text-white mb-4 focus:border-blue-500 outline-none"
                />

                <label className="text-neutral-500 text-xs font-bold uppercase mb-1 block">Market</label>
                <div className="grid grid-cols-2 gap-2 mb-4">
                    {markets.map((m: string) => (
                        <button 
                            key={m}
                            onClick={() => setMarket(m)}
                            className={`p-3 rounded-lg text-sm font-bold border ${market === m ? 'bg-blue-600 border-blue-500 text-white' : 'bg-black border-neutral-800 text-neutral-500'}`}
                        >
                            {m}
                        </button>
                    ))}
                    <button 
                        onClick={handleQuickAddMarket}
                        className="p-3 rounded-lg text-sm font-bold border border-dashed border-neutral-600 text-neutral-400 hover:text-white hover:border-white transition-colors flex items-center justify-center gap-1"
                    >
                        <Plus size={16}/> New
                    </button>
                </div>

                <button onClick={handleSubmit} className="w-full bg-white text-black font-black py-4 rounded-xl text-lg uppercase shadow-lg active:scale-95 transition-transform">
                    Save Customer
                </button>
             </div>
        </div>
    )
}

const ImportForm = ({ onImport }: any) => {
    const [text, setText] = useState('');
    const process = () => {
        const lines = text.split('\n');
        const imported: Customer[] = [];
        lines.forEach(line => {
        const parts = line.split(/[,\t]/);
        if (parts.length >= 2) {
            const serialNo = parts[0]?.trim();
            const name = parts[1]?.trim();
            const mobile = parts[2]?.trim();
            const market = parts[3]?.trim() || 'Daily';
            if (serialNo && name) {
            imported.push({ serialNo, name, mobile, market, currentBatteryIds: [] });
            }
        }
        });
        if (imported.length > 0) {
            onImport(imported);
            setText('');
        } else {
            alert("No valid data found.");
        }
    };
    return (
        <div className="flex flex-col gap-4">
             <div className="bg-neutral-800 p-3 rounded-lg text-xs text-neutral-400">
                Paste Excel/CSV data here. Format:<br/>
                <span className="font-mono text-white">Serial, Name, Mobile, Market</span>
            </div>
            <textarea 
                className="h-64 bg-neutral-900 border border-neutral-700 rounded-lg p-3 text-white font-mono text-xs focus:outline-none focus:border-yellow-500"
                placeholder={`101, John Doe, 9876543210, Sunday\n102, Jane Smith, 8765432109, Wednesday`}
                value={text}
                onChange={e => setText(e.target.value)}
            />
            <button onClick={process} className="bg-white text-black font-black uppercase tracking-widest py-3 rounded-xl text-sm shadow-lg hover:bg-neutral-200">
                Import Data
            </button>
        </div>
    )
}

const BatteryFinder = ({ batteries, customers, onClose }: any) => {
    const [searchId, setSearchId] = useState('');
    const battery = batteries.find((b: BatteryItem) => b.id.toLowerCase() === searchId.toLowerCase());
    let owner: Customer | undefined;
    if (battery && battery.assignedTo) {
        owner = customers.find((c: Customer) => c.serialNo === battery.assignedTo);
    }
    return (
        <div className="fixed inset-0 z-50 bg-neutral-900 p-4 flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-black text-white">Find Battery</h2>
                <button onClick={onClose} className="bg-neutral-800 p-2 rounded-full"><X size={20}/></button>
            </div>
            <div className="mb-4">
                <input 
                    type="text" 
                    placeholder="Enter ID # (e.g. DS105)"
                    className="w-full bg-black border border-neutral-700 text-white text-3xl font-mono font-bold p-4 rounded-xl text-center focus:border-blue-500 outline-none uppercase"
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    autoFocus
                />
            </div>
            {searchId && (
                <div className="bg-neutral-800 rounded-xl p-4 flex-1">
                    {!battery && <div className="text-neutral-500 text-center">ID not found.</div>}
                    {battery && battery.status === 'available' && (
                        <div className="text-center">
                             <div className="text-green-500 font-bold text-lg mb-2">AVAILABLE</div>
                             {battery.color && (
                                 <div className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-neutral-900 border border-neutral-700" style={{ color: battery.color }}>
                                     Series Color
                                 </div>
                             )}
                        </div>
                    )}
                    {battery && battery.status === 'rented' && owner && (
                        <div className="text-center">
                            <div className="text-xs text-neutral-400 uppercase font-bold mb-1">Holder</div>
                            <div className="text-5xl font-black text-white mb-1">{owner.serialNo}</div>
                            <div className="text-xl text-blue-400 font-bold mb-2">{owner.name}</div>
                            <div className="bg-neutral-900 px-2 py-1 text-xs rounded inline-block text-neutral-500">
                                {owner.market}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

const root = createRoot(document.getElementById('root')!);
root.render(<App />);