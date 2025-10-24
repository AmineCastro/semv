import React, { useMemo, useState } from 'react';
// FIX: Imported Species type for explicit map typing.
import type { MockData, Role, StockItem, Lot, Species, SeedStand, Provenance, QualityCheck } from '../types';
import Card from './shared/Card';

interface StockStatusProps {
    data: MockData;
    currentUserRole: Role;
}

const srsIdMap: { [key: string]: string } = {
    'SRS Azrou': 'srs-01',
    'SRS Sidi Amira': 'srs-02',
    'SRS Chefchaouen': 'srs-03',
    'SRS Marrakech': 'srs-04',
};

type LotQuality = 'Très bonne viabilité' | 'Bonne viabilité' | 'Viabilité moyenne' | 'Faible viabilité' | 'Très faible viabilité' | 'Non viable' | 'Non testé';

interface ReportRow {
    group: string;
    species: string;
    lotId: string;
    sourceName: string; 
    harvestDate: string;
    lastTestDate: string | null;
    germinationRate: number | null;
    thousandSeedWeight: number | null;
    initialStockKg: number;
    currentStockKg: number;
    lotQuality: LotQuality;
}

const getLotQualityClass = (germination?: number | null): LotQuality => {
    if (germination === null || germination === undefined) return 'Non testé';
    if (germination >= 90) return 'Très bonne viabilité';
    if (germination >= 80) return 'Bonne viabilité';
    if (germination >= 60) return 'Viabilité moyenne';
    if (germination >= 40) return 'Faible viabilité';
    if (germination >= 20) return 'Très faible viabilité';
    return 'Non viable'; // for < 20%
};

const getQualityClassColor = (quality: LotQuality) => {
    switch (quality) {
        case 'Très bonne viabilité':
            return 'text-emerald-600 font-semibold';
        case 'Bonne viabilité':
            return 'text-green-600 font-semibold';
        case 'Viabilité moyenne':
            return 'text-sky-600';
        case 'Faible viabilité':
            return 'text-amber-600';
        case 'Très faible viabilité':
            return 'text-orange-600';
        case 'Non viable':
            return 'text-red-600 font-bold';
        default:
            return 'text-slate-500';
    }
};


const StockStatus: React.FC<StockStatusProps> = ({ data, currentUserRole }) => {
    
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [filterSpecies, setFilterSpecies] = useState('all');
    const [filterSrs, setFilterSrs] = useState('all');

    const uniqueSpeciesInStock = useMemo(() => {
        const speciesIds = new Set(data.stockItems.map(item => item.speciesId));
        return Array.from(speciesIds).map(id => data.species.find(s => s.id === id)).filter(Boolean) as Species[];
    }, [data.stockItems, data.species]);

    const reportData = useMemo(() => {
        const { species, lots, stockItems, seedStands, provenances, qualityChecks, distributions } = data;
        const srsId = (currentUserRole !== 'Central SSP') ? srsIdMap[currentUserRole!] : null;

        let visibleStockItems = stockItems;
    
        // SRS filtering
        if (srsId) {
            visibleStockItems = visibleStockItems.filter(item => item.srsId === srsId);
        } else if (filterSrs !== 'all') { // Central SSP can filter
            visibleStockItems = visibleStockItems.filter(item => item.srsId === filterSrs);
        }

        // Species filtering
        if (filterSpecies !== 'all') {
            visibleStockItems = visibleStockItems.filter(item => item.speciesId === filterSpecies);
        }

        // Date filtering
        if (startDate || endDate) {
            const start = startDate ? new Date(startDate) : null;
            if (start) start.setHours(0, 0, 0, 0);
            
            const end = endDate ? new Date(endDate) : null;
            if (end) end.setHours(23, 59, 59, 999);

            visibleStockItems = visibleStockItems.filter(item => {
                const entryDate = new Date(item.entryDate);
                const matchesStart = !start || entryDate >= start;
                const matchesEnd = !end || entryDate <= end;
                return matchesStart && matchesEnd;
            });
        }


        // Efficient lookups
        // FIX: Explicitly type speciesMap to help TypeScript infer types correctly.
        const speciesMap = new Map<string, Species>(species.map(s => [s.id, s]));
        const seedStandMap = new Map(seedStands.map(ss => [ss.id, ss.name]));
        const provenanceMap = new Map(provenances.map(p => [p.id, p.name]));
        
        const latestQcMap = new Map<string, QualityCheck>();
        qualityChecks.forEach(qc => {
            if (!latestQcMap.has(qc.lotId) || new Date(qc.date) > new Date(latestQcMap.get(qc.lotId)!.date)) {
                latestQcMap.set(qc.lotId, qc);
            }
        });

        const distributedQtyMap = new Map<string, number>();
        distributions.forEach(dist => {
            distributedQtyMap.set(dist.stockItemId, (distributedQtyMap.get(dist.stockItemId) || 0) + dist.quantityKg);
        });

        const rows: ReportRow[] = visibleStockItems.map(item => {
            const lot = lots.find(l => l.id === item.lotId);
            if (!lot) return null;

            const species = speciesMap.get(lot.speciesId);
            if (!species) return null;

            const sourceName = lot.seedStandId ? seedStandMap.get(lot.seedStandId) : (lot.provenanceId ? provenanceMap.get(lot.provenanceId) : 'N/A');
            
            const latestQc = latestQcMap.get(lot.id);
            const distributedQty = distributedQtyMap.get(item.id) || 0;
            const initialStockKg = item.quantityKg + distributedQty;

            const germinationRate = latestQc?.germinationRate || null;
            const lotQuality = getLotQualityClass(germinationRate);
            
            return {
                group: species.group,
                species: species.commonName,
                lotId: lot.id,
                sourceName: sourceName || 'N/A',
                harvestDate: lot.harvestDate,
                lastTestDate: latestQc?.date || null,
                germinationRate,
                thousandSeedWeight: latestQc?.thousandSeedWeight || null,
                initialStockKg,
                currentStockKg: item.quantityKg,
                lotQuality,
            };
        }).filter((row): row is ReportRow => row !== null);

        // Group rows by species group
        const grouped = rows.reduce((acc, row) => {
            const groupName = row.group || 'Non classé';
            if (!acc[groupName]) {
                acc[groupName] = [];
            }
            acc[groupName].push(row);
            return acc;
        }, {} as Record<string, ReportRow[]>);

        // Sort groups and rows within groups
        Object.keys(grouped).forEach(group => {
            grouped[group].sort((a, b) => a.species.localeCompare(b.species) || a.lotId.localeCompare(b.lotId));
        });

        return Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0]));
    }, [data, currentUserRole, startDate, endDate, filterSrs, filterSpecies]);

    const grandTotal = useMemo(() => {
        const initial = reportData.reduce((groupSum, [, rows]) => groupSum + rows.reduce((rowSum, r) => rowSum + r.initialStockKg, 0), 0);
        const current = reportData.reduce((groupSum, [, rows]) => groupSum + rows.reduce((rowSum, r) => rowSum + r.currentStockKg, 0), 0);
        return { initial, current };
    }, [reportData]);
    
    const cellClass = "px-3 py-2 border border-slate-300 text-sm";
    const headerClass = `${cellClass} font-semibold bg-slate-100 text-slate-600`;
    const centerHeaderClass = `${headerClass} text-center align-middle`;

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Situation du Stock</h1>
            <Card>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 items-end">
                    <div>
                        <label htmlFor="startDate" className="block text-sm font-medium text-slate-700">Période du (date d'entrée)</label>
                        <input
                            id="startDate"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                    </div>
                    <div>
                        <label htmlFor="endDate" className="block text-sm font-medium text-slate-700">Au</label>
                        <input
                            id="endDate"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                    </div>
                    {currentUserRole === 'Central SSP' && (
                        <div>
                            <label htmlFor="srs-filter" className="block text-sm font-medium text-slate-700">Filtrer par SRS</label>
                            <select id="srs-filter" value={filterSrs} onChange={e => setFilterSrs(e.target.value)} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500">
                                <option value="all">Tous les SRS</option>
                                {data.srs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                    )}
                    <div>
                        <label htmlFor="species-filter" className="block text-sm font-medium text-slate-700">Filtrer par Espèce</label>
                        <select id="species-filter" value={filterSpecies} onChange={e => setFilterSpecies(e.target.value)} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500">
                            <option value="all">Toutes les espèces</option>
                            {uniqueSpeciesInStock.map(s => <option key={s.id} value={s.id}>{s.commonName}</option>)}
                        </select>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="min-w-full border-collapse border border-slate-300">
                        <thead className="text-xs uppercase tracking-wider">
                            <tr className="text-center">
                                <th rowSpan={2} className={centerHeaderClass}>Groupe d'espèce</th>
                                <th rowSpan={2} className={centerHeaderClass}>Espèce</th>
                                <th rowSpan={2} className={centerHeaderClass}>N° du lot</th>
                                <th rowSpan={2} className={centerHeaderClass}>Peuplement semencier</th>
                                <th rowSpan={2} className={centerHeaderClass}>Date de récolte</th>
                                <th colSpan={2} className={centerHeaderClass}>Germination</th>
                                <th rowSpan={2} className={centerHeaderClass}>Poids de 1000 graines (g)</th>
                                <th colSpan={2} className={centerHeaderClass}>Stock (Quantité en Kg)</th>
                                <th rowSpan={2} className={centerHeaderClass}>Qualité du lot (*)</th>
                            </tr>
                            <tr className="text-center">
                                <th className={centerHeaderClass}>Date du dernier test</th>
                                <th className={centerHeaderClass}>Faculté germinative</th>
                                <th className={centerHeaderClass}>Stock initial</th>
                                <th className={centerHeaderClass}>Stock courant</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportData.length === 0 ? (
                                <tr><td colSpan={11} className={`${cellClass} text-center py-8 text-slate-500`}>Aucune donnée de stock disponible pour les filtres sélectionnés.</td></tr>
                            ) : (
                                <>
                                    {reportData.map(([group, rows]) => {
                                        const groupInitialTotal = rows.reduce((sum, r) => sum + r.initialStockKg, 0);
                                        const groupCurrentTotal = rows.reduce((sum, r) => sum + r.currentStockKg, 0);
                                        
                                        return (
                                            <React.Fragment key={group}>
                                                {rows.map((row, index) => (
                                                    <tr key={row.lotId} className="hover:bg-slate-50">
                                                        {index === 0 && <td rowSpan={rows.length} className={`${cellClass} font-semibold align-top bg-slate-50`}>{group}</td>}
                                                        <td className={cellClass}>{row.species}</td>
                                                        <td className={cellClass}>{row.lotId}</td>
                                                        <td className={cellClass}>{row.sourceName}</td>
                                                        <td className={cellClass}>{row.harvestDate}</td>
                                                        <td className={`${cellClass} text-center`}>{row.lastTestDate || '-'}</td>
                                                        <td className={`${cellClass} text-center`}>{row.germinationRate ? `${row.germinationRate.toFixed(2)}%` : '-'}</td>
                                                        <td className={`${cellClass} text-center`}>{row.thousandSeedWeight ? row.thousandSeedWeight.toFixed(2) : '-'}</td>
                                                        <td className={`${cellClass} text-right`}>{(row.initialStockKg ?? 0).toFixed(2)}</td>
                                                        <td className={`${cellClass} text-right font-semibold`}>{(row.currentStockKg ?? 0).toFixed(2)}</td>
                                                        <td className={`${cellClass} text-center ${getQualityClassColor(row.lotQuality)}`}>{row.lotQuality}</td>
                                                    </tr>
                                                ))}
                                                <tr className="bg-yellow-100 font-bold">
                                                    <td colSpan={8} className={`${cellClass} text-right`}>Sous-total {group}</td>
                                                    <td className={`${cellClass} text-right`}>{(groupInitialTotal ?? 0).toFixed(2)}</td>
                                                    <td className={`${cellClass} text-right`}>{(groupCurrentTotal ?? 0).toFixed(2)}</td>
                                                    <td className={cellClass}></td>
                                                </tr>
                                            </React.Fragment>
                                        );
                                    })}
                                </>
                            )}
                        </tbody>
                         <tfoot>
                            <tr className="bg-green-100 font-bold">
                                <td colSpan={8} className={`${cellClass} text-right`}>Total Général</td>
                                <td className={`${cellClass} text-right`}>{(grandTotal.initial ?? 0).toFixed(2)}</td>
                                <td className={`${cellClass} text-right`}>{(grandTotal.current ?? 0).toFixed(2)}</td>
                                <td className={cellClass}></td>
                            </tr>
                        </tfoot>
                    </table>
                     <p className="text-xs text-slate-500 mt-4 italic">(*): Qualité basée sur le dernier test de germination: Très bonne (≥90%), Bonne (80-89%), Moyenne (60-79%), Faible (40-59%), Très faible (20-39%), Non viable (&lt;20%).</p>
                </div>
            </Card>
        </div>
    );
};

export default StockStatus;